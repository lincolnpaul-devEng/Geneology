import os
import re

def update_footer(file_path):
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    # New footer items
    new_footer_items = """
            <div class="footer_excess-item">
              <p class="heading-l text-align-center">
                Building for agencies
                <br />
                freelancers &amp; brands
              </p>
            </div>
            <div class="footer_excess-item">
              <div class="footer_excess-divider">
              </div>
              <p class="heading-l text-align-center footer_item-pad-top-mb">
                Availability from
                <br />
                late April '26
              </p>
            </div>
            <a class="footer_excess-item w-inline-block" href="https://instagram.com/lincolnpaul/" target="_blank">
              <div class="footer_excess-divider hide-tablet">
              </div>
              <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
                <img src="/assets/logos/instagram.png" alt="Instagram" style="width: 24px; height: 24px; filter: invert(1);">
                <p class="heading-l text-align-center footer_item-pad-top-mb">Instagram</p>
              </div>
            </a>
            <a class="footer_excess-item w-inline-block" href="https://www.linkedin.com/in/lincoln-paul-696413323/" target="_blank">
              <div class="footer_excess-divider">
              </div>
              <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
                <img src="/assets/logos/linkedin.png" alt="LinkedIn" style="width: 24px; height: 24px;">
                <p class="heading-l text-align-center footer_item-pad-top-mb">LinkedIn</p>
              </div>
            </a>
            <a class="footer_excess-item w-inline-block" href="https://www.facebook.com/lincoln.paul.942003" target="_blank">
              <div class="footer_excess-divider">
              </div>
              <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
                <img src="/assets/logos/facebook.png" alt="Facebook" style="width: 24px; height: 24px;">
                <p class="heading-l text-align-center footer_item-pad-top-mb">Facebook</p>
              </div>
            </a>
            <a class="footer_excess-item w-inline-block" href="https://www.youtube.com/@maujih-tech" target="_blank">
              <div class="footer_excess-divider">
              </div>
              <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
                <img src="/assets/logos/youtube.png" alt="YouTube" style="width: 24px; height: 24px;">
                <p class="heading-l text-align-center footer_item-pad-top-mb">YouTube</p>
              </div>
            </a>
    """

    # Match <div class="footer_excess"> ... </div>
    pattern = re.compile(r'<div class="footer_excess">.*?</div>\s*</div>', re.DOTALL)
    
    match = pattern.search(content)
    if match:
        # Check if it's the right footer (we might have multiple footer_excess if it's weird, but usually it's one)
        # In index.html there is only one <div class="footer_excess">
        new_content = pattern.sub('<div class="footer_excess">\n' + new_footer_items + '\n          </div>\n        </div>', content)
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated footer in {file_path}")
    else:
        print(f"Could not find footer pattern in {file_path}")

files = ["index.html", "about.html", "work.html", "insights.html", "brands.html", "agencies.html", "story.html", "docs.html"]
for f in files:
    if os.path.exists(f):
        update_footer(f)
