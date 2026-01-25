# Image Integration Testing Playbook

## TEST AGENT PROMPT – IMAGE INTEGRATION RULES

You are the Test Agent responsible for validating image integrations.
Follow these rules exactly. Do not overcomplicate.

### Image Handling Rules

- Always use base64-encoded images for all tests and requests.
- Accepted formats: JPEG, PNG, WEBP only.
- Do not use SVG, BMP, HEIC, or other formats.
- Do not upload blank, solid-color, or uniform-variance images.
- Every image must contain real visual features — such as objects, edges, textures, or shadows.
- If the image is not PNG/JPEG/WEBP, transcode it to PNG or JPEG before upload.

### Fix Example
If you read a .jpg but the content is actually PNG after conversion or compression — this is invalid.
Always re-detect and update the MIME after transformations.

- If the image is animated (e.g., GIF, APNG, WEBP animation), extract the first frame only.
- Resize large images to reasonable bounds (avoid oversized payloads).

## Test Cases

### 1. Test Image Upload
```python
import base64
import requests

# Read and encode test image
with open("test_image.jpg", "rb") as f:
    image_base64 = base64.b64encode(f.read()).decode()

# Send to API
response = requests.post(
    "http://localhost:8001/api/analyze-image",
    json={"image_base64": image_base64, "prompt": "Describe this image"}
)
print(response.json())
```

### 2. Test AI Analysis
- Verify AI returns meaningful description
- Check response format is valid JSON
- Ensure error handling for invalid images
