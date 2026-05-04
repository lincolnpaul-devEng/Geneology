import os

def update_menu(file_path):
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    # Define the old menu items block (using regex or simple replace if possible)
    # Actually, I'll just replace the entire menu-inner content to be safe.
    
    import re
    
    new_menu_inner = """
        <div class="util__item-mask menu-item">
         <a class="menu_item w-inline-block" data-mi="" href="agencies.html">
          <div class="menu-item__bg" data-mi-bg="">
          </div>
          <div class="menu-item__inner" data-mi-inner="" data-text="For Agencies">
           <span class="menu-item-inner__text" data-mi-text="">
            For Agencies
           </span>
           <div class="menu-item-inner__icon" data-mi-icon="" id="">
            <svg class="menu-item-inner__arrow" data-mi-arrow="" fill="none" viewbox="0 0 40 40" width="100%" xmlns="http://www.w3.org/2000/svg">
             <path d="M13.286 8H32V26.714H28.1634V14.778L10.8988 32L8 29.1439L25.222 11.8366H13.286V8Z" fill="currentColor">
             </path>
            </svg>
           </div>
          </div>
         </a>
        </div>
        <div class="util__item-mask menu-item">
         <a class="menu_item w-inline-block" data-mi="" href="brands.html">
          <div class="menu-item__bg" data-mi-bg="">
          </div>
          <div class="menu-item__inner" data-mi-inner="" data-text="For Brands">
           <span class="menu-item-inner__text" data-mi-text="">
            For Brands
           </span>
           <div class="menu-item-inner__icon" data-mi-icon="" id="">
            <svg class="menu-item-inner__arrow" data-mi-arrow="" fill="none" viewbox="0 0 40 40" width="100%" xmlns="http://www.w3.org/2000/svg">
             <path d="M13.286 8H32V26.714H28.1634V14.778L10.8988 32L8 29.1439L25.222 11.8366H13.286V8Z" fill="currentColor">
             </path>
            </svg>
           </div>
          </div>
         </a>
        </div>
        <div class="util__item-mask menu-item">
         <a class="menu_item w-inline-block" data-mi="" href="story.html">
          <div class="menu-item__bg" data-mi-bg="">
          </div>
          <div class="menu-item__inner" data-mi-inner="" data-text="Brand Story">
           <span class="menu-item-inner__text" data-mi-text="">
            Brand Story
           </span>
           <div class="menu-item-inner__icon" data-mi-icon="" id="">
            <svg class="menu-item-inner__arrow" data-mi-arrow="" fill="none" viewbox="0 0 40 40" width="100%" xmlns="http://www.w3.org/2000/svg">
             <path d="M13.286 8H32V26.714H28.1634V14.778L10.8988 32L8 29.1439L25.222 11.8366H13.286V8Z" fill="currentColor">
             </path>
            </svg>
           </div>
          </div>
         </a>
        </div>
        <div class="util__item-mask menu-item">
         <a class="menu_item w-inline-block" data-mi="" href="docs.html">
          <div class="menu-item__bg" data-mi-bg="">
          </div>
          <div class="menu-item__inner" data-mi-inner="" data-text="Documentation">
           <span class="menu-item-inner__text" data-mi-text="">
            Documentation
           </span>
           <div class="menu-item-inner__icon" data-mi-icon="" id="">
            <svg class="menu-item-inner__arrow" data-mi-arrow="" fill="none" viewbox="0 0 40 40" width="100%" xmlns="http://www.w3.org/2000/svg">
             <path d="M13.286 8H32V26.714H28.1634V14.778L10.8988 32L8 29.1439L25.222 11.8366H13.286V8Z" fill="currentColor">
             </path>
            </svg>
           </div>
          </div>
         </a>
        </div>
        <div class="util__item-mask menu-item">
         <a class="menu_item w-inline-block" data-jump-to="#section_cases" data-mi="" href="index.html#section_cases">
          <div class="menu-item__bg" data-mi-bg="">
          </div>
          <div class="menu-item__inner" data-mi-inner="" data-text="Works">
           <span class="menu-item-inner__text" data-mi-text="">
            Works
           </span>
           <div class="menu-item-inner__icon" data-mi-icon="" id="">
            <svg class="menu-item-inner__arrow" data-mi-arrow="" fill="none" viewbox="0 0 40 40" width="100%" xmlns="http://www.w3.org/2000/svg">
             <path d="M13.286 8H32V26.714H28.1634V14.778L10.8988 32L8 29.1439L25.222 11.8366H13.286V8Z" fill="currentColor">
             </path>
            </svg>
           </div>
          </div>
         </a>
        </div>
        <div class="util__item-mask menu-item">
         <a class="menu_item w-inline-block" data-jump-to="#section_insights" data-mi="" href="index.html#section_insights">
          <div class="menu-item__bg" data-mi-bg="">
          </div>
          <div class="menu-item__inner" data-mi-inner="" data-text="Insights">
           <span class="menu-item-inner__text" data-mi-text="">
            Insights
           </span>
           <div class="menu-item-inner__icon" data-mi-icon="" id="">
            <svg class="menu-item-inner__arrow" data-mi-arrow="" fill="none" viewbox="0 0 40 40" width="100%" xmlns="http://www.w3.org/2000/svg">
             <path d="M13.286 8H32V26.714H28.1634V14.778L10.8988 32L8 29.1439L25.222 11.8366H13.286V8Z" fill="currentColor">
             </path>
            </svg>
           </div>
          </div>
         </a>
        </div>
        <div class="util__item-mask menu-item">
         <a class="menu_item w-inline-block" data-mi="" href="about.html" id="about-link">
          <div class="menu-item__bg" data-mi-bg="">
          </div>
          <div class="menu-item__inner" data-mi-inner="" data-text="About">
           <span class="menu-item-inner__text" data-mi-text="">
            About
           </span>
           <div class="menu-item-inner__icon" data-mi-icon="" id="">
            <svg class="menu-item-inner__arrow" data-mi-arrow="" fill="none" viewbox="0 0 40 40" width="100%" xmlns="http://www.w3.org/2000/svg">
             <path d="M13.286 8H32V26.714H28.1634V14.778L10.8988 32L8 29.1439L25.222 11.8366H13.286V8Z" fill="currentColor">
             </path>
            </svg>
           </div>
          </div>
         </a>
        </div>
        <div class="util__item-mask menu-item">
         <a class="menu_item w-inline-block" data-mi="" href="mailto:paullincoln428@gmail.com">
          <div class="menu-item__bg" data-mi-bg="">
          </div>
          <div class="menu-item__inner" data-mi-inner="" data-text="Contact">
           <span class="menu-item-inner__text" data-mi-text="">
            Contact
           </span>
           <div class="menu-item-inner__icon" data-mi-icon="" id="">
            <svg class="menu-item-inner__arrow" data-mi-arrow="" fill="none" viewbox="0 0 40 40" width="100%" xmlns="http://www.w3.org/2000/svg">
             <path d="M13.286 8H32V26.714H28.1634V14.778L10.8988 32L8 29.1439L25.222 11.8366H13.286V8Z" fill="currentColor">
             </path>
            </svg>
           </div>
          </div>
         </a>
        </div>
    """

    # We need to find <div class="menu-inner"> ... </div> and replace its content
    pattern = re.compile(r'(<div class="menu-inner">).*?(<div class="util__item-mask menu-item">\s*<a class="menu_item is--social)', re.DOTALL)
    
    if pattern.search(content):
        # We replace up to the social links
        new_content = pattern.sub(r'\1' + new_menu_inner + r'\2', content)
        
        # Set active state based on filename
        filename = os.path.basename(file_path)
        if filename == "about.html":
            new_content = new_content.replace('href="about.html" id="about-link"', 'aria-current="page" class="menu_item w-inline-block w--current" data-mi="" href="about.html"')
        elif filename == "agencies.html":
            new_content = new_content.replace('href="agencies.html"', 'aria-current="page" class="menu_item w-inline-block w--current" data-mi="" href="agencies.html"')
        elif filename == "brands.html":
            new_content = new_content.replace('href="brands.html"', 'aria-current="page" class="menu_item w-inline-block w--current" data-mi="" href="brands.html"')
        elif filename == "story.html":
            new_content = new_content.replace('href="story.html"', 'aria-current="page" class="menu_item w-inline-block w--current" data-mi="" href="story.html"')
        elif filename == "docs.html":
            new_content = new_content.replace('href="docs.html"', 'aria-current="page" class="menu_item w-inline-block w--current" data-mi="" href="docs.html"')
        
        # Clean up the placeholder ID
        new_content = new_content.replace('id="about-link"', '')

        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(new_content)
        print(f"Updated {file_path}")
    else:
        print(f"Could not find menu pattern in {file_path}")

files = ["index.html", "about.html", "work.html", "insights.html", "brands.html", "agencies.html", "story.html", "docs.html"]
for f in files:
    if os.path.exists(f):
        update_menu(f)
