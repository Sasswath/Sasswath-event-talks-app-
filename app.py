import os
import re
import xml.etree.ElementTree as ET
import time
from datetime import datetime
import requests
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache configuration
CACHE_DURATION = 300  # 5 minutes
cache = {
    "data": None,
    "last_fetched": 0
}

def strip_html_tags(text):
    """Strip HTML tags and tidy up whitespace."""
    # Remove HTML tags
    clean = re.compile(r'<.*?>')
    text = re.sub(clean, '', text)
    # Decode basic HTML entities that might be left
    text = text.replace('&nbsp;', ' ').replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&').replace('&quot;', '"')
    # Normalize whitespaces
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def fetch_and_parse_feed():
    """Fetch BigQuery release notes Atom feed and parse individual updates."""
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }
    
    response = requests.get(url, headers=headers, timeout=15)
    response.raise_for_status()
    
    # Parse the Atom feed XML
    root = ET.fromstring(response.content)
    
    # Define XML namespaces
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    updates = []
    
    # Loop through each <entry>
    for entry in root.findall('atom:entry', ns):
        # Extract basic elements
        entry_id = entry.find('atom:id', ns).text if entry.find('atom:id', ns) is not None else ""
        date_str = entry.find('atom:title', ns).text if entry.find('atom:title', ns) is not None else ""
        updated_str = entry.find('atom:updated', ns).text if entry.find('atom:updated', ns) is not None else ""
        
        # Link
        link_elem = entry.find('atom:link[@rel="alternate"]', ns)
        link = link_elem.attrib.get('href', '') if link_elem is not None else 'https://cloud.google.com/bigquery/docs/release-notes'
        
        # Content
        content_elem = entry.find('atom:content', ns)
        if content_elem is None or content_elem.text is None:
            continue
            
        content_html = content_elem.text.strip()
        
        # We split the entry content by <h3> headers to isolate individual updates.
        # Example content structure:
        # <h3>Feature</h3>
        # <p>Description...</p>
        # <h3>Fixed</h3>
        # <p>Fix details...</p>
        matches = list(re.finditer(r'<h3[^>]*>(.*?)</h3>', content_html))
        
        if not matches:
            # Fallback if there are no <h3> tags
            clean_text = strip_html_tags(content_html)
            truncated = clean_text[:200] + "..." if len(clean_text) > 200 else clean_text
            tweet_text = f"BigQuery Update ({date_str}): {truncated}\n\nRead details: {link}"
            
            updates.append({
                "id": entry_id,
                "date": date_str,
                "updated_at": updated_str,
                "type": "General",
                "content": content_html,
                "link": link,
                "tweet_text": tweet_text
            })
            continue
            
        for i, match in enumerate(matches):
            update_type = match.group(1).strip()
            start_pos = match.end()
            end_pos = matches[i+1].start() if i + 1 < len(matches) else len(content_html)
            update_content = content_html[start_pos:end_pos].strip()
            
            # Sub-id to uniquely identify this single update card
            sub_id = f"{entry_id}#{i}"
            
            # Format custom tweet text
            clean_text = strip_html_tags(update_content)
            # Create a nice summarized tweet text
            tweet_intro = f"📢 #BigQuery {update_type} ({date_str}):"
            available_len = 280 - len(tweet_intro) - len(link) - 10 # padding for spacing & tags
            
            if len(clean_text) > available_len:
                truncated_text = clean_text[:available_len - 3] + "..."
            else:
                truncated_text = clean_text
                
            tweet_text = f"{tweet_intro}\n{truncated_text}\n\n{link}"
            
            updates.append({
                "id": sub_id,
                "date": date_str,
                "updated_at": updated_str,
                "type": update_type,
                "content": update_content,
                "link": link,
                "tweet_text": tweet_text
            })
            
    return updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    if force_refresh or cache["data"] is None or (current_time - cache["last_fetched"]) > CACHE_DURATION:
        try:
            updates = fetch_and_parse_feed()
            cache["data"] = updates
            cache["last_fetched"] = current_time
            return jsonify({
                "status": "success",
                "source": "network",
                "last_fetched": datetime.fromtimestamp(cache["last_fetched"]).strftime('%Y-%m-%d %H:%M:%S'),
                "updates": updates
            })
        except Exception as e:
            # Fallback to cache if network fails, or return error if cache is empty
            if cache["data"] is not None:
                return jsonify({
                    "status": "warning",
                    "message": f"Failed to refresh: {str(e)}. Displaying cached data.",
                    "source": "cache",
                    "last_fetched": datetime.fromtimestamp(cache["last_fetched"]).strftime('%Y-%m-%d %H:%M:%S'),
                    "updates": cache["data"]
                })
            else:
                return jsonify({
                    "status": "error",
                    "message": f"Failed to retrieve release notes: {str(e)}",
                    "updates": []
                }), 500
    
    return jsonify({
        "status": "success",
        "source": "cache",
        "last_fetched": datetime.fromtimestamp(cache["last_fetched"]).strftime('%Y-%m-%d %H:%M:%S'),
        "updates": cache["data"]
    })

if __name__ == '__main__':
    # Flask default runs on 127.0.0.1:5000
    app.run(host='127.0.0.1', port=5000, debug=True)
