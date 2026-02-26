import sys
import json
import requests

def refine_prompt(user_prompt, api_key):
    """
    Refines the user's simple prompt into a detailed fashion description
    using xAI's text model (Grok).
    """
    try:
        url = "https://api.x.ai/v1/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        
        # Construct a prompt that asks for a detailed description
        system_content = (
            "You are a professional fashion designer and prompt engineer. "
            "Your task is to take a simple clothing description and enhance it "
            "into a highly detailed, photorealistic description suitable for AI image generation. "
            "Focus on fabric textures, materials, cuts, fits, and stylistic details. "
            "Do NOT include any view angles (like 'front view' or 'side view') or body descriptions. "
            "Keep it strictly about the outfit/clothing. "
            "Output ONLY the refined description text, no intro/outro."
        )

        data = {
            "model": "grok-2-1212",  # Using the latest stable Grok model
            "messages": [
                {"role": "system", "content": system_content},
                {"role": "user", "content": f"Refine this clothing description: {user_prompt}"}
            ],
            "stream": False,
            "temperature": 0.6
        }

        # Short timeout for text generation to keep it snappy
        response = requests.post(url, headers=headers, json=data, timeout=30)
        
        if response.status_code == 200:
            refined = response.json()['choices'][0]['message']['content'].strip()
            # If refinement returns something valid, use it
            if refined:
                print(f"\n[Grok Refined Prompt]: {refined}\n", file=sys.stderr)
                return refined
            
        return user_prompt # Fallback

    except Exception as e:
        # Fallback to original prompt if refinement fails
        return user_prompt

def generate_image(base64_image, prompt, view_type, api_key, outfit_only=False):
    """
    Image EDIT (Virtual Try-On)
    - Preserves identity
    - Changes ONLY clothing
    - Uses xAI Grok Image Edit endpoint
    - outfit_only: If True, extracts outfit from already-generated image (no prompt refinement)
    """

    if outfit_only:
        # ── OUTFIT EXTRACTION MODE ──
        # The input image is an already-generated front view with the outfit on a person.
        # We just need to isolate the clothing — no user prompt or refinement needed.
        full_prompt = (
            "Extract the outfit/clothing from this image and display them as TWO SEPARATE pieces. "
            "Show the TOP garment (shirt/blouse/jacket) in the UPPER half and the "
            "BOTTOM garment (pants/trousers/skirt) in the LOWER half. "
            "There MUST be a clear VISIBLE GAP of empty white/transparent space between "
            "the top piece and the bottom piece — they should NOT touch or overlap. "
            "Remove the person completely. "
            "NO human body, NO mannequin, NO ghost body, NO skin visible. "
            "Each piece should be centered horizontally, laid flat, "
            "with realistic fabric folds, e-commerce product photo style. "
            "Clean white/transparent background. "
            "Photorealistic, high-detail, realistic fabric texture."
        )
        refined_clothing_prompt = "[Outfit Extraction - No refinement needed]"
        print(f"\n[Outfit Only Mode]: Extracting outfit from generated image\n", file=sys.stderr)
    else:
        # ── NORMAL MODE ──
        # Refine the user's prompt first
        refined_clothing_prompt = refine_prompt(prompt, api_key)

        view_prompts = {
            "front": (
                "front view, facing camera directly, full body, "
                "natural standing posture, neutral pose"
            ),
            "left": (
                "left side profile view, exactly 90 degrees left, "
                "full body, natural posture"
            ),
            "back": (
                "back view, facing directly away, "
                "full body, natural posture"
            ),
        }

        view_description = view_prompts.get(view_type, view_prompts["front"])

        full_prompt = (
            f"Edit the input image. Replace ONLY the clothing with: {refined_clothing_prompt}. "
            f"DO NOT change face, skin tone, hair, body shape, pose, height, background, or lighting. "
            f"Maintain exact identity and proportions. "
            f"{view_description}. "
            f"Photorealistic, high-detail, realistic fabric texture, AR-ready virtual try-on."
        )

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }

    payload = {
        "model": "grok-imagine-image", # Specifically requested model for image edit
        "prompt": full_prompt,
        "image": {
            "url": f"data:image/jpeg;base64,{base64_image}",
            "detail": "high"
        },
        "n": 1,
        "resolution": "1k",
        "quality": "high",
        "response_format": "url"
    }

    try:
        response = requests.post(
            "https://api.x.ai/v1/images/edits",
            headers=headers,
            json=payload,
            timeout=120
        )

        if response.status_code != 200:
            return {
                "success": False,
                "error": response.text
            }

        data = response.json()

        return {
            "success": True,
            "result": data["data"][0]["url"],
            "refined_prompt": refined_clothing_prompt
        }

    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# 🔥 ENTRY POINT — READ FROM STDIN (IMPORTANT)
if __name__ == "__main__":
    try:
        input_json = sys.stdin.read()

        if not input_json:
            raise ValueError("No input received from stdin")

        input_data = json.loads(input_json)

        result = generate_image(
            base64_image=input_data["base64Image"],
            prompt=input_data["prompt"],
            view_type=input_data.get("viewType", "front"),
            api_key=input_data["apiKey"],
            outfit_only=input_data.get("outfitOnly", False)
        )

        print(json.dumps(result))

    except Exception as e:
        print(json.dumps({
            "success": False,
            "error": f"Python stdin error: {str(e)}"
        }))