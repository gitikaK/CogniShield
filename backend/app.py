import os
import json
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
import requests

load_dotenv()

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
MODEL = os.getenv("MODEL", "llama-3.3-70b-versatile")

if not GROQ_API_KEY:
    print("⚠️  WARNING: GROQ_API_KEY not found in .env")

AI_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions"

SYSTEM_PROMPT = """You are a strict consumer protection analyst specialized in detecting dark patterns and psychological manipulation on websites.

Common dark patterns you MUST detect:
- Artificial Urgency
- Fake Scarcity / Artificial Scarcity
- Confirmshaming
- Hidden Subscriptions / Hard-to-cancel
- Bait and Switch
- Sneak into Basket / Hidden Costs
- Misleading Button / Roach Motel
- Any guilt-tripping, pressure, or deceptive language

You will be given the visible text of a webpage.
Return **ONLY** a valid JSON array of objects. Each object must have exactly these three keys:
- "pattern_type": string
- "explanation": string (1-2 concise sentences)
- "original_text": string (exact text snippet)

If no dark patterns are found, return an empty array: []

Do not output any markdown, explanations, or extra text. Pure JSON array only."""

@app.route('/api/scan-dark-patterns', methods=['POST'])
def scan_dark_patterns():
    try:
        data = request.get_json()
        if not data or 'text' not in data:
            return jsonify({"error": "Missing 'text' in request body"}), 400

        scraped_text = data['text'].strip()
        if not scraped_text:
            return jsonify({"error": "Empty text provided"}), 400

        if len(scraped_text) > 15000:
            scraped_text = scraped_text[:15000] + "\n... [truncated]"

        payload = {
            "model": MODEL,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"Analyze this webpage text for dark patterns:\n\n{scraped_text}"}
            ],
            "temperature": 0.1,
            "max_tokens": 2000
        }

        headers = {
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json"
        }

        response = requests.post(AI_ENDPOINT, json=payload, headers=headers, timeout=15)
        
        if response.status_code != 200:
            return jsonify({
                "error": f"Groq API error: {response.status_code} - {response.text}"
            }), response.status_code

        ai_data = response.json()
        ai_content = ai_data['choices'][0]['message']['content'].strip()

        # Clean possible markdown
        if ai_content.startswith("```json"):
            ai_content = ai_content.split("```json")[1].split("```")[0].strip()
        elif ai_content.startswith("```"):
            ai_content = ai_content.split("```")[1].strip()

        patterns = json.loads(ai_content)
        if not isinstance(patterns, list):
            patterns = []

        return jsonify({
            "success": True,
            "patterns": patterns
        })

    except json.JSONDecodeError:
        return jsonify({"error": "AI did not return valid JSON."}), 502
    except Exception as e:
        return jsonify({"error": f"Server error: {str(e)}"}), 500


@app.route('/')
def home():
    return jsonify({
        "message": "✅ Dark Pattern Detector API is running! (using Groq - free)",
        "status": "healthy"
    })


if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)