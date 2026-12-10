# Jaja’s Practice Room
Extract the ZIP. Upload the HTML, CSS, JavaScript and SVG files together in the directory your static host serves. Keep index.html at its root. No build command, package installation, server or API key is needed.

Use HTTPS for microphone recording. For a local preview, run python3 -m http.server 8000 in the extracted directory and open http://localhost:8000 on the same computer.

This app stores history and recordings in IndexedDB and practice preferences in localStorage. Each browser and origin has its own data. Moving the app to another domain starts a separate history. Download recordings you want to keep from Answer history on the original site.

Keep the voice/ folder alongside index.html. It contains the English and Filipino narration for all built-in prompts. Custom prompts use the device’s speech voices.
