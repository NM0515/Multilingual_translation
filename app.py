from flask import Flask, render_template, request, jsonify
import json
import requests
import urllib.parse
import os
from deep_translator import GoogleTranslator

app = Flask(__name__)

# Load local dataset (JSON)
local_translations = {}
dataset_path = os.path.join(os.path.dirname(__file__), 'dataset.json')

try:
    with open(dataset_path, 'r', encoding='utf-8') as f:
        local_translations = json.load(f)
        print("Loaded dataset.json successfully!")
except Exception as e:
    print(f"Warning: Could not load dataset.json. Error: {e}")


@app.route('/')
def index():
    """Serves the main application page."""
    return render_template('index.html')


@app.route('/translate', methods=['POST'])
def translate():
    """API endpoint to translate text, prioritizing the local JSON dataset."""
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Invalid JSON request'}), 400

    text = data.get('text', '').strip()
    src_lang = data.get('source', 'en-US')
    tgt_lang = data.get('target', 'es-ES')

    if not text:
        return jsonify({'translatedText': ''})

    text_lower = text.lower()

    # 1. Search in our local JSON dataset first
    if src_lang in local_translations:
        if text_lower in local_translations[src_lang]:
            translations_for_word = local_translations[src_lang][text_lower]
            if tgt_lang in translations_for_word:
                return jsonify({
                    'translatedText': translations_for_word[tgt_lang],
                    'source': 'local_dataset'
                })

    # 2. Fallback to Google Translate API if not found in dataset
    try:
        # Google Translate prefers standard ISO codes, extract standard 2 letters
        api_src = src_lang.split('-')[0] if 'zh' not in src_lang else src_lang
        api_tgt = tgt_lang.split('-')[0] if 'zh' not in tgt_lang else tgt_lang

        # Initialize deep-translator and fetch translation
        translator = GoogleTranslator(source=api_src, target=api_tgt)
        translated = translator.translate(text)
        
        # Validating API response format
        if translated:
            return jsonify({
                'translatedText': translated,
                'source': 'external_api'
            })
    except Exception as e:
        print(f"API Translation error: {e}")

    # Neither the dataset nor the external API was successful
    return jsonify({'error': 'Translation failed. Term not in dataset and API is unreachable.'}), 500


if __name__ == '__main__':
    app.run(debug=True, port=5000)
