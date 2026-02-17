"""
Pre-download rembg model to avoid download during first use
Run this script once after installation: python download_rembg_model.py
"""
import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
os.environ['GLOG_minloglevel'] = '3'
os.environ['ABSL_MIN_LOG_LEVEL'] = '3'

import warnings
warnings.filterwarnings('ignore')

print("Downloading rembg model (u2net.onnx)...")
print("This is a one-time download of ~176MB")
print("Please wait...")

from rembg import remove
from PIL import Image
import io
import numpy as np

# Create a small dummy image to trigger model download
dummy_image = Image.new('RGB', (100, 100), color='white')

# This will download the model if not present
try:
    result = remove(dummy_image)
    print("\n✅ Model downloaded successfully!")
    print("The virtual try-on system is ready to use.")
except Exception as e:
    print(f"\n❌ Error: {e}")
    print("Please check your internet connection and try again.")
