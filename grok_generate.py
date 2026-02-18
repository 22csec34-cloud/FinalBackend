import sys
import json
import requests

def generate_image(base64_image, prompt, view_type, api_key):
    """
    Image EDIT (Virtual Try-On)
    - Preserves identity
    - Changes ONLY clothing
    - Uses xAI Grok Image Edit endpoint
    """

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
        "outfit": (
            "ONLY the outfit, isolated clothing, transparent background, "
            "NO human body, NO mannequin, NO ghost body, "
            "centered, symmetrical, realistic fabric folds, "
            "e-commerce product photo"
        )
    }

    view_description = view_prompts.get(view_type, view_prompts["front"])

    full_prompt = (
        f"Edit the input image. Replace ONLY the clothing with: {prompt}. "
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
        "model": "grok-imagine-image-pro",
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
            "result": data["data"][0]["url"]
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
            api_key=input_data["apiKey"]
        )

        print(json.dumps(result))

    except Exception as e:
        print(json.dumps({
            "success": False,
            "error": f"Python stdin error: {str(e)}"
        }))