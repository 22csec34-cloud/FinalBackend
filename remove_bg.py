import sys
import os
from rembg import remove
from PIL import Image
import io

def remove_background(input_path, output_path):
    """
    Remove background from an image and save as PNG with transparency
    """
    try:
        # Open the image
        with open(input_path, 'rb') as input_file:
            input_data = input_file.read()
        
        # Remove background
        output_data = remove(input_data)
        
        # Save the output image
        output_image = Image.open(io.BytesIO(output_data))
        output_image.save(output_path, 'PNG')
        
        return {
            "success": True,
            "output_path": output_path
        }
    
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

if __name__ == "__main__":
    if len(sys.argv) != 3:
        print({"success": False, "error": "Usage: python remove_bg.py <input_path> <output_path>"})
        sys.exit(1)
    
    input_path = sys.argv[1]
    output_path = sys.argv[2]
    
    if not os.path.exists(input_path):
        print({"success": False, "error": f"Input file not found: {input_path}"})
        sys.exit(1)
    
    result = remove_background(input_path, output_path)
    
    import json
    print(json.dumps(result))
