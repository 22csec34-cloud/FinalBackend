require('dotenv').config();

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const mongoose = require('mongoose');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Order = require('./models/Order'); // Import Order model


const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';

/* -------------------- Middleware -------------------- */
app.use(cors());
app.use(express.json({ limit: '500mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// New: Create Order
app.post('/api/orders', verifyToken, async function (req, res) {
  try {
    const { items, totalAmount } = req.body;

    // Calculate estimated delivery (e.g., 5 days from now)
    const estimatedDelivery = new Date();
    estimatedDelivery.setDate(estimatedDelivery.getDate() + 5);

    const newOrder = new Order({
      userId: req.user.userId,
      items: items,
      totalAmount: totalAmount,
      estimatedDelivery: estimatedDelivery,
      measurements: req.body.measurements
    });

    await newOrder.save();

    res.status(201).json({ success: true, order: newOrder });
  } catch (err) {
    console.error('Create Order Error:', err);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// New: Get User Orders
app.get('/api/orders', verifyToken, async function (req, res) {
  try {
    const orders = await Order.find({ userId: req.user.userId }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Get Orders Error:', err);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

app.use(function (req, res, next) {
  console.log('[Request]', req.method, req.path);
  next();
});

/* -------------------- MongoDB -------------------- */
mongoose
  .connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/styleweaver')
  .then(function () {
    console.log('MongoDB connected');
  })
  .catch(function (err) {
    console.error('MongoDB connection error:', err);
  });

/* -------------------- Auth Routes -------------------- */

app.post('/api/auth/signup', async function (req, res) {
  try {
    const email = req.body.email;
    const password = req.body.password;
    const height = req.body.height;
    const weight = req.body.weight;
    const name = req.body.name;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const existingUser = await User.findOne({ email: email });
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
      email: email,
      password: hashedPassword,
      height: height,
      weight: weight,
      name: name
    });
    await newUser.save();

    const token = jwt.sign({ userId: newUser._id }, JWT_SECRET, { expiresIn: '24h' });

    res.status(201).json({
      token: token,
      user: {
        email: newUser.email,
        id: newUser._id,
        height: newUser.height,
        weight: newUser.weight,
        name: newUser.name,
        profilePicture: newUser.profilePicture
      }
    });

  } catch (err) {
    console.error('Signup Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// New: Update Profile (Name, Height, Weight, ProfilePicture)
app.put('/api/user/profile', verifyToken, async function (req, res) {
  try {
    const { name, height, weight, profilePicture } = req.body;
    const user = await User.findById(req.user.userId);

    if (!user) return res.status(404).json({ error: 'User not found' });

    if (name) user.name = name;
    if (height) user.height = height;
    if (weight) user.weight = weight;
    if (profilePicture) {
      // Handle base64 image if sent directly
      if (profilePicture.startsWith('data:image')) {
        const base64Data = profilePicture.replace(/^data:image\/\w+;base64,/, "");
        const fileName = `profile-${user._id}-${Date.now()}.png`;
        const filePath = path.join(__dirname, 'uploads', fileName);
        fs.writeFileSync(filePath, base64Data, 'base64');
        user.profilePicture = `http://localhost:${PORT}/uploads/${fileName}`;
      } else {
        user.profilePicture = profilePicture;
      }
    }

    await user.save();

    res.json({
      success: true,
      user: {
        email: user.email,
        id: user._id,
        height: user.height,
        weight: user.weight,
        name: user.name,
        profilePicture: user.profilePicture
      }
    });

  } catch (err) {
    console.error('Update Profile Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/auth/login', async function (req, res) {
  try {
    const email = req.body.email;
    const password = req.body.password;

    const user = await User.findOne({ email: email });
    if (!user) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '24h' });

    res.json({
      token: token,
      user: {
        email: user.email,
        id: user._id,
        name: user.name,
        height: user.height,
        weight: user.weight,
        profilePicture: user.profilePicture
      }
    });

  } catch (err) {
    console.error('Login Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/* -------------------- Grok xAI Image Generation via Python -------------------- */

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure uploads directory exists
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.post("/api/generate-outfit", verifyToken, async function (req, res) {
  try {
    const userImage = req.body.userImage;
    const outfitDescription = req.body.outfitDescription;
    const viewType = req.body.viewType || "front";
    const firstImageUrl = req.body.firstImageUrl; // URL of front-view image for outfit extraction

    if (!userImage || !outfitDescription) {
      return res.status(400).json({ error: "Image and description required" });
    }

    let base64Image;
    let outfitOnly = false;

    // For outfit view: use the first generated image instead of user's photo
    if (viewType === "outfit" && firstImageUrl) {
      console.log("[Grok] Outfit view → downloading first generated image...");
      try {
        const imgResponse = await axios({
          url: firstImageUrl,
          method: "GET",
          responseType: "arraybuffer"
        });
        base64Image = Buffer.from(imgResponse.data).toString("base64");
        outfitOnly = true;
        console.log("[Grok] Using first generated image for outfit extraction");
      } catch (dlErr) {
        console.error("[Grok] Failed to download first image, falling back to user image:", dlErr.message);
        base64Image = userImage.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");
      }
    } else {
      // Normal flow: use the user's uploaded photo
      base64Image = userImage.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");
    }

    console.log("[Grok] Generating", viewType, "view via Python...");

    const payload = {
      base64Image: base64Image,
      prompt: outfitDescription,
      viewType: viewType,
      apiKey: process.env.GROK_API_KEY,
      outfitOnly: outfitOnly // Flag: skip prompt refinement for outfit extraction
    };

    const venvPython = path.join(__dirname, "../venv/Scripts/python.exe");
    const scriptPath = path.join(__dirname, "grok_generate.py");

    // ✅ SPAWN WITHOUT ARGUMENT PAYLOAD
    const python = spawn(venvPython, [scriptPath], {
      stdio: ["pipe", "pipe", "pipe"]
    });

    let pythonOutput = "";
    let pythonError = "";

    python.stdout.on("data", data => {
      pythonOutput += data.toString();
    });

    python.stderr.on("data", data => {
      const output = data.toString();
      pythonError += output;
      console.log(output); // Print Python stderr (including refined prompt) to console
    });

    // ✅ SEND JSON VIA STDIN (NO LIMIT)
    python.stdin.write(JSON.stringify(payload));
    python.stdin.end();

    python.on("close", async code => {
      if (code !== 0) {
        console.error("Python Error:", pythonError);
        return res.status(500).json({
          error: "Python process failed",
          details: pythonError
        });
      }

      let result;
      try {
        result = JSON.parse(pythonOutput);
      } catch (e) {
        console.error("Python Output:", pythonOutput);
        return res.status(500).json({ error: "Invalid Python response" });
      }

      if (!result.success) {
        return res.status(500).json({ error: result.error });
      }


      const grokImageUrl = result.result;

      // 🔽 Download image locally
      const imageResponse = await axios({
        url: grokImageUrl,
        method: "GET",
        responseType: "arraybuffer"
      });

      const fileName = `generated-${Date.now()}-${Math.floor(
        Math.random() * 1000
      )}.png`;

      const finalFilePath = path.join(UPLOADS_DIR, fileName);

      // Save original image immediately
      fs.writeFileSync(finalFilePath, imageResponse.data);

      const localImageUrl = `http://localhost:${PORT}/uploads/${fileName}`;

      // Save into user imageSets - REMOVED to avoid duplicates
      // The frontend now calls /api/save-image-set when all 4 views are done
      /* 
      const user = await User.findById(req.user.userId);
      if (user) {
        user.imageSets.push({
          setId: Date.now().toString(),
          description: outfitDescription,
          generatedAt: new Date(),
          images: [
            {
              viewType: viewType,
              url: localImageUrl,
              label: `Generated ${viewType}`
            }
          ]
        });
        await user.save();
      }
      */

      // Respond immediately
      res.json({
        success: true,
        imageUrl: localImageUrl,
        originalUrl: grokImageUrl
      });

      // Process background removal asynchronously (non-blocking)
      console.log("[BG Removal] Starting background removal (async)...");

      const tempFilePath = path.join(UPLOADS_DIR, `temp_${fileName}`);
      const bgRemovedPath = path.join(UPLOADS_DIR, `nobg_${fileName}`);

      // Copy original to temp
      fs.copyFileSync(finalFilePath, tempFilePath);

      const venvPython = path.join(__dirname, "../venv/Scripts/python.exe");
      const removeBgScript = path.join(__dirname, "remove_bg.py");

      const bgRemovalProcess = spawn(venvPython, [
        removeBgScript,
        tempFilePath,
        bgRemovedPath
      ]);

      let bgOutput = "";
      let bgError = "";

      bgRemovalProcess.stdout.on("data", data => {
        bgOutput += data.toString();
      });

      bgRemovalProcess.stderr.on("data", data => {
        bgError += data.toString();
      });

      bgRemovalProcess.on("close", code => {
        // Clean up temp file
        if (fs.existsSync(tempFilePath)) {
          fs.unlinkSync(tempFilePath);
        }

        if (code !== 0) {
          console.error("[BG Removal] Failed:", bgError);
          console.log("[BG Removal] Original image remains");
        } else {
          console.log("[BG Removal] Success! BG-removed version saved as nobg_" + fileName);
        }
      });
    });

  } catch (err) {
    console.error("Server Error:", err);
    res.status(500).json({ error: err.message });
  }
});


/* -------------------- Auth Middleware -------------------- */

function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({ error: 'Access denied' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(400).json({ error: 'Invalid token' });
  }
}

/* -------------------- Gallery -------------------- */

// Legacy: Save individual images
app.post('/api/save-gallery-image', verifyToken, async function (req, res) {
  try {
    const imageUrl = req.body.imageUrl;
    const label = req.body.label;

    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.savedImages.push({ url: imageUrl, label: label });
    await user.save();

    res.json({ success: true });

  } catch (err) {
    console.error('Save Gallery Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// New: Save complete image set (4 images)
app.post('/api/save-image-set', verifyToken, async function (req, res) {
  try {
    const { description, images } = req.body;

    if (!images || !Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: 'Images array required' });
    }

    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const imageSet = {
      description: description || 'Custom outfit',
      generatedAt: new Date(),
      images: images.map(img => ({
        viewType: img.viewType,
        url: img.url,
        label: img.label
      }))
    };

    user.imageSets.push(imageSet);
    await user.save();

    res.json({ success: true, setId: imageSet.setId });

  } catch (err) {
    console.error('Save Image Set Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// New: Delete image set
app.delete('/api/user/image-set/:setId', verifyToken, async function (req, res) {
  try {
    const { setId } = req.params;

    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Filter out the image set with the matching ID
    const initialLength = user.imageSets ? user.imageSets.length : 0;

    if (user.imageSets) {
      user.imageSets = user.imageSets.filter(set =>
        set.setId !== setId && set._id.toString() !== setId
      );
    }

    // Also check savedImages (legacy) just in case, though we primarily use imageSets now
    // logic for savedImages deletion if needed could go here, but focusing on imageSets

    await user.save();

    if (user.imageSets.length === initialLength) {
      return res.status(404).json({ error: 'Image set not found' });
    }

    res.json({ success: true });

  } catch (err) {
    console.error('Delete Image Set Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// New: Generate Outfit Suggestions via Gemini
const { GoogleGenerativeAI } = require("@google/generative-ai");
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

app.post('/api/generate-suggestions', verifyToken, async function (req, res) {
  try {
    const { setId, outfitDescription } = req.body;

    // Find user and specific image set
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const imageSet = user.imageSets.find(set => set.setId === setId || set._id.toString() === setId);
    if (!imageSet) return res.status(404).json({ error: 'Outfit not found' });

    // Check if suggestions already exist
    if (imageSet.suggestions && imageSet.suggestions.styling) {
      return res.json({ suggestions: imageSet.suggestions });
    }

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const prompt = `You are a professional fashion stylist. Based on this outfit description: "${imageSet.description || outfitDescription}", provide structured fashion advice.
    
    Return the response in strictly valid JSON format with three keys:
    {
      "styling": "Advice on how to wear and style this outfit...",
      "accessories": "Specific recommendations for jewelry, shoes, bags...",
      "occasions": "Best events or settings to wear this outfit..."
    }
    Do not use markdown formatting like \`\`\`json. Just return the raw JSON string.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().replace(/```json/g, '').replace(/```/g, '').trim();

    let suggestionsData;
    try {
      suggestionsData = JSON.parse(text);
    } catch (e) {
      // Fallback if JSON parsing fails
      suggestionsData = {
        styling: text,
        accessories: "Check styling section",
        occasions: "Check styling section"
      };
    }

    // Save to DB
    imageSet.suggestions = {
      ...suggestionsData,
      generatedAt: new Date()
    };

    await user.save();

    res.json({ suggestions: imageSet.suggestions });

  } catch (err) {
    console.error('Generative Suggestions Error:', err);
    res.status(500).json({ error: 'Failed to generate suggestions' });
  }
});

// New: Save Favorite Suggestion
app.post('/api/user/favorites', verifyToken, async function (req, res) {
  try {
    const { setId, imageUrl, description, styling, accessories, occasions } = req.body;

    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!user.favoriteSuggestions) {
      user.favoriteSuggestions = [];
    }

    // Check if already saved
    const exists = user.favoriteSuggestions.some(fav => fav.setId === setId);
    if (exists) {
      return res.status(400).json({ error: 'Suggestion already saved' });
    }

    user.favoriteSuggestions.push({
      setId,
      imageUrl,
      description,
      styling,
      accessories,
      occasions
    });

    await user.save();
    res.json({ success: true, favorites: user.favoriteSuggestions });

  } catch (err) {
    console.error('Save Favorite Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// New: Get User Favorites
app.get('/api/user/favorites', verifyToken, async function (req, res) {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user.favoriteSuggestions || []);
  } catch (err) {
    console.error('Get Favorites Error:', err);
    res.status(500).json({ error: 'Failed to fetch favorites' });
  }
});

// Unsplash API config
const UNSPLASH_ACCESS_KEY = 'pSq7qZtiKQKxxFvkZHc1MHNEfpMWghmJ5ZBnngOqug8';

// Helper: Search Unsplash for a fashion clothing image
async function searchUnsplashImage(query) {
  try {
    const res = await axios.get('https://api.unsplash.com/search/photos', {
      params: {
        query: query + ' clothing fashion',
        per_page: 1,
        orientation: 'portrait',
        content_filter: 'high'
      },
      headers: {
        'Authorization': `Client-ID ${UNSPLASH_ACCESS_KEY}`
      }
    });

    if (res.data.results && res.data.results.length > 0) {
      const photo = res.data.results[0];
      return {
        url: photo.urls.small,
        likes: photo.likes || Math.floor(Math.random() * 400) + 100
      };
    }
    return null;
  } catch (err) {
    console.error(`[Unsplash] Search failed for "${query}":`, err.message);
    return null;
  }
}

// Get Trending Styles — Grok for names + Unsplash for real images
app.get('/api/trending', async function (req, res) {
  try {
    console.log('[Trending] Fetching trends...');
    const GROK_KEY = process.env.GROK_API_KEY;

    let productList = [];

    // Step 1: Get product names + tags from Grok
    if (GROK_KEY) {
      try {
        const grokRes = await axios.post(
          'https://api.x.ai/v1/chat/completions',
          {
            model: "grok-3",
            messages: [
              {
                role: "system",
                content:
                  "You are a fashion clothing product curator. STRICT RULES:\n" +
                  "1. Return ONLY actual fashion CLOTHING garments (shirts, dresses, jackets, pants, skirts, coats, hoodies, suits, blouses, sweaters, jeans, kurtas, sarees, tops, trousers).\n" +
                  "2. Do NOT include accessories, shoes, jewelry, bags, watches, hats, belts, or perfumes.\n" +
                  "3. NO DUPLICATES — each item must be a DIFFERENT type of clothing.\n" +
                  "4. Do NOT include any image URLs.\n" +
                  "5. Return ONLY a valid JSON array of exactly 10 objects.\n" +
                  "6. Each object: { \"title\": \"specific product name\", \"tag\": \"#hashtag1 #hashtag2\" }\n" +
                  "Output ONLY the JSON array, nothing else."
              },
              {
                role: "user",
                content: "Give me 10 unique trending fashion clothing products with hashtag tags. No images needed."
              }
            ],
            temperature: 0.9
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${GROK_KEY}`
            }
          }
        );

        const content = grokRes.data.choices[0].message.content;
        const cleanContent = content.replace(/```json/g, '').replace(/```/g, '').trim();
        productList = JSON.parse(cleanContent);
        console.log(`[Trending] Grok returned ${productList.length} products`);
      } catch (grokErr) {
        console.error('[Trending] Grok failed:', grokErr.message);
      }
    }

    // Fallback product names if Grok fails
    if (!Array.isArray(productList) || productList.length === 0) {
      productList = [
        { title: "Oversized Linen Blazer", tag: "#Blazer #Oversized #Linen" },
        { title: "Pleated Midi Skirt", tag: "#Skirt #Pleated #Midi" },
        { title: "Cropped Denim Jacket", tag: "#Denim #Jacket #Cropped" },
        { title: "Satin Slip Dress", tag: "#Dress #Satin #Evening" },
        { title: "Wide-Leg Trousers", tag: "#Trousers #WideLeg #Tailored" },
        { title: "Knit Turtleneck Sweater", tag: "#Sweater #Turtleneck #Knit" },
        { title: "Cargo Jogger Pants", tag: "#Cargo #Joggers #Streetwear" },
        { title: "Floral Wrap Blouse", tag: "#Blouse #Floral #Summer" },
        { title: "Leather Biker Jacket", tag: "#Leather #Biker #Edgy" },
        { title: "Cotton Hoodie", tag: "#Hoodie #Cotton #Comfort" }
      ];
    }

    // Filter out non-clothing items
    const BLOCKED = ['shoe', 'sneaker', 'boot', 'sandal', 'heel', 'bag', 'handbag', 'watch', 'ring', 'necklace', 'bracelet', 'earring', 'sunglasses', 'hat', 'belt', 'perfume', 'wallet'];
    productList = productList.filter(item => {
      if (!item?.title) return false;
      const t = item.title.toLowerCase();
      return !BLOCKED.some(kw => t.includes(kw));
    });

    // Deduplicate by title
    const seenTitles = new Set();
    productList = productList.filter(item => {
      const key = item.title.toLowerCase().trim();
      if (seenTitles.has(key)) return false;
      seenTitles.add(key);
      return true;
    });

    // Take max 10
    productList = productList.slice(0, 10);

    // Step 2: Fetch real images from Unsplash for each product
    console.log(`[Trending] Fetching Unsplash images for ${productList.length} products...`);

    const trends = [];
    const seenPhotoUrls = new Set();

    for (let i = 0; i < productList.length; i++) {
      const product = productList[i];
      const result = await searchUnsplashImage(product.title);

      if (result && !seenPhotoUrls.has(result.url)) {
        seenPhotoUrls.add(result.url);
        trends.push({
          id: trends.length + 1,
          title: product.title,
          tag: product.tag || '',
          image: result.url,
          likes: result.likes
        });
      }
    }

    console.log(`[Trending] Returning ${trends.length} items with real Unsplash images`);
    res.json(trends);

  } catch (err) {
    console.error('Trending API Error:', err.response ? err.response.data : err.message);
    res.status(500).json({ error: 'Failed to fetch trends' });
  }
});

// New: Analyze Outfit Image (Gemini Vision)
app.post('/api/analyze-outfit', verifyToken, async function (req, res) {
  try {
    const { image, gender, bodyType, occasion } = req.body;

    if (!image) {
      return res.status(400).json({ error: 'Image is required' });
    }

    // Clean base64 if needed
    const base64Image = image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" }); // Using 1.5-flash for confirmed vision support

    const promptText = `You are a professional fashion stylist and image-based outfit analyst.

Analyze the given outfit image carefully and generate a structured style recommendation.

User context:
- Gender: ${gender || 'Not specified'}
- Body type: ${bodyType || 'Not specified'}
- Occasion preference: ${occasion || 'Casual / Street / Formal'}
- Climate: India (hot & humid)

Based on the image, provide:

1. Outfit Analysis
- Type of clothing worn
- Overall style vibe (streetwear, minimal, formal, sporty)

2. Fabric Recommendation
- Best fabric alternatives suitable for hot weather
- Breathability and comfort level

3. Color Improvement
- Color combinations that will enhance this outfit
- Skin-tone friendly suggestions

4. Hairstyle Suggestions
- 2–3 hairstyles that match this outfit style

5. Footwear Recommendations
- Sneakers / shoes that best match
- Color and style suggestions

6. Accessories (Optional)
- Watch, bag, glasses, etc.

Respond in **clean bullet points**, short and practical.
Do NOT mention AI, image models, or assumptions.`;

    const imagePart = {
      inlineData: {
        data: base64Image,
        mimeType: "image/jpeg",
      },
    };

    const result = await model.generateContent([promptText, imagePart]);
    const response = await result.response;
    const text = response.text();

    res.json({ analysis: text });

  } catch (err) {
    console.error('Analyze Outfit Error:', err);
    res.status(500).json({ error: 'Failed to analyze outfit' });
  }
});

// Get user's image sets
app.get('/api/user/image-sets', verifyToken, async function (req, res) {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    res.json(user.imageSets || []);

  } catch (err) {
    console.error('Get Image Sets Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Legacy: Get individual images
app.get('/api/user/gallery', verifyToken, async function (req, res) {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Combine both old savedImages and new imageSets
    const allImages = [...user.savedImages];

    // Flatten imageSets into individual images for backward compatibility
    if (user.imageSets) {
      user.imageSets.forEach(set => {
        set.images.forEach(img => {
          allImages.push({
            url: img.url,
            label: img.label,
            createdAt: set.generatedAt,
            description: set.description,
            viewType: img.viewType
          });
        });
      });
    }

    res.json(allImages);

  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

/* -------------------- Legacy Virtual Try-On -------------------- */

const VIRTUAL_TRY_ON_DIR = path.join(__dirname, '../virtual_try_fashion');
const ASSETS_DIR = path.join(VIRTUAL_TRY_ON_DIR, 'assets');
const VENV_PYTHON = path.join(__dirname, '../venv/Scripts/python.exe');
const SCRIPT_PATH = path.join(VIRTUAL_TRY_ON_DIR, 'main.py');

if (!fs.existsSync(ASSETS_DIR)) {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
}

app.post('/api/try-on', function (req, res) {
  try {
    const imageUrl = req.body.imageUrl;
    if (!imageUrl) return res.status(400).json({ error: 'Image URL required' });

    // Create unique filename to avoid conflicts and verify saving
    const timestamp = Date.now();
    const imagePath = path.join(ASSETS_DIR, `input_${timestamp}.png`);

    // Check if it's a URL or Base64
    if (imageUrl.startsWith('http')) {
      // Assuming URL format: http://localhost:PORT/uploads/filename.png
      const filename = imageUrl.split('/').pop();
      const localUploadPath = path.join(__dirname, 'uploads', filename);

      // Try to use background-removed version first (nobg_ prefix)
      const nobgFilename = filename.startsWith('nobg_') ? filename : `nobg_${filename}`;
      const nobgPath = path.join(__dirname, 'uploads', nobgFilename);

      let sourceImagePath = localUploadPath;

      if (fs.existsSync(nobgPath)) {
        console.log(`[TryOn] Using background-removed version: ${nobgPath}`);
        sourceImagePath = nobgPath;
      } else if (fs.existsSync(localUploadPath)) {
        console.log(`[TryOn] Using original file: ${localUploadPath}`);
        sourceImagePath = localUploadPath;
      } else {
        console.error(`[TryOn] File not found locally: ${localUploadPath}`);
        return res.status(404).json({ error: 'Source image not found on server' });
      }

      fs.copyFileSync(sourceImagePath, imagePath);
    } else {
      // Assume Base64
      const base64Data = imageUrl.replace(/^data:image\/\w+;base64,/, '');
      console.log(`[TryOn] Saving Base64 image to: ${imagePath}`);
      fs.writeFileSync(imagePath, base64Data, 'base64');
    }


    if (!fs.existsSync(VENV_PYTHON)) {
      console.error('[TryOn] Python environment not found');
      return res.status(500).json({ error: 'Python env not found' });
    }

    // Check if image actually exists now
    if (!fs.existsSync(imagePath)) {
      console.error('[TryOn] Failed to write image file');
      return res.status(500).json({ error: 'Failed to save image file' });
    }

    console.log(`[TryOn] Spawning Python script: ${VENV_PYTHON} -u ${SCRIPT_PATH} --image "${imagePath}"`);

    const py = spawn(VENV_PYTHON, ["-u", SCRIPT_PATH, "--image", imagePath], {
      cwd: VIRTUAL_TRY_ON_DIR,
      env: {
        ...process.env,
        // Suppress TensorFlow/MediaPipe/ABSL warnings
        TF_CPP_MIN_LOG_LEVEL: '3',
        GLOG_minloglevel: '3',
        ABSL_MIN_LOG_LEVEL: '3',
        // Suppress Python warnings
        PYTHONWARNINGS: 'ignore',
        // Disable progress bars for rembg
        TQDM_DISABLE: '1'
      }
    });

    py.stdout.on('data', (data) => {
      const output = data.toString();
      // Only log important messages, not progress bars
      if (!output.includes('%|') && !output.includes('B/s')) {
        console.log(`[TryOn Output]: ${output.trim()}`);
      }
    });

    py.stderr.on('data', (data) => {
      const error = data.toString();
      // Filter out known benign warnings/info - only show real errors
      const shouldIgnore =
        error.includes('WARNING: All log messages before absl::InitializeLog()') ||
        error.includes('Feedback manager requires') ||
        error.includes('SymbolDatabase.GetPrototype()') ||
        error.includes('Downloading data from') ||
        error.includes('%|') ||
        error.includes('B/s') ||
        error.includes('W0000 00:00');

      if (!shouldIgnore) {
        console.error(`[TryOn Error]: ${error.trim()}`);
      }
    });

    py.on('close', (code) => {
      console.log(`[TryOn] Process exited with code ${code}`);
    });

    // We don't unref() so we can track it, but we still respond immediately
    res.json({ success: true, message: "AR process started" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/* -------------------- Start Server -------------------- */

app.listen(PORT, function () {
  console.log('🚀 Server running on http://localhost:' + PORT);
});