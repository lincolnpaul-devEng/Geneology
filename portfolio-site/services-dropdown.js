// services-dropdown.js
// Interactive Services Mega Dropdown for Tedora Limited

export function initServicesDropdown() {
  if (document.getElementById('services-dropdown-menu')) return;

  const dropdownHTML = `
    <style>
      .nav-services-wrapper {
        position: relative;
        display: inline-block;
      }

      .nav-caret {
        display: inline-block;
        margin-left: 4px;
        font-size: 0.75em;
        transition: transform 0.3s ease;
        vertical-align: middle;
      }

      .nav-services-wrapper.active .nav-caret {
        transform: rotate(180deg);
      }

      #services-dropdown-menu {
        display: none;
        position: absolute;
        top: calc(100% + 12px);
        left: 50%;
        transform: translateX(-50%) translateY(10px);
        width: 860px;
        max-width: 92vw;
        max-height: 80vh;
        overflow-y: auto;
        background: rgba(11, 20, 14, 0.96);
        backdrop-filter: blur(20px) saturate(180%);
        border: 1px solid rgba(137, 26, 32, 0.4);
        border-radius: 16px;
        padding: 24px;
        box-shadow: 0 30px 70px rgba(0, 0, 0, 0.8), 0 0 40px rgba(137, 26, 32, 0.15);
        z-index: 999999;
        opacity: 0;
        transition: opacity 0.3s ease, transform 0.3s ease;
      }

      #services-dropdown-menu.show {
        display: block;
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }

      .svc-dd-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-bottom: 12px;
        margin-bottom: 16px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      }

      .svc-dd-header h3 {
        font-family: 'Syne', sans-serif;
        font-size: 1rem;
        font-weight: 700;
        color: #ffffff;
        margin: 0;
        letter-spacing: 0.5px;
        text-transform: uppercase;
      }

      .svc-dd-all-link {
        color: #891A20;
        font-size: 0.82rem;
        font-weight: 700;
        text-decoration: none;
        transition: color 0.2s ease;
      }
      .svc-dd-all-link:hover {
        color: #a02128;
      }

      .svc-dd-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 16px;
      }

      .svc-dd-cat {
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 10px;
        padding: 14px;
      }

      .svc-dd-cat-title {
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 1.2px;
        text-transform: uppercase;
        color: #891A20;
        margin-bottom: 10px;
        display: block;
      }

      .svc-dd-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .svc-dd-link {
        display: block;
        color: rgba(255, 255, 255, 0.85);
        font-size: 0.84rem;
        font-weight: 500;
        text-decoration: none;
        padding: 5px 8px;
        border-radius: 6px;
        transition: background 0.2s ease, color 0.2s ease, transform 0.2s ease;
      }

      .svc-dd-link:hover {
        background: rgba(137, 26, 32, 0.25);
        color: #ffffff;
        transform: translateX(4px);
      }

      @media (max-width: 768px) {
        #services-dropdown-menu {
          position: fixed;
          top: 80px;
          left: 5%;
          right: 5%;
          transform: none;
          width: 90%;
        }
        #services-dropdown-menu.show {
          transform: none;
        }
      }
    </style>

    <div id="services-dropdown-menu">
      <div class="svc-dd-header">
        <h3>Tedora Services Directory</h3>
        <a href="service-detail.html" data-barba-prevent="self" class="svc-dd-all-link">View All Services →</a>
      </div>

      <div class="svc-dd-grid">
        <!-- 1. Software Development -->
        <div class="svc-dd-cat">
          <span class="svc-dd-cat-title">Software Development</span>
          <ul class="svc-dd-list">
            <li><a href="service-detail.html?service=custom-corporate-website" data-barba-prevent="self" class="svc-dd-link">Custom Corporate Website</a></li>
            <li><a href="service-detail.html?service=mobile-app-development" data-barba-prevent="self" class="svc-dd-link">Mobile App Development</a></li>
            <li><a href="service-detail.html?service=custom-software-erp-pos" data-barba-prevent="self" class="svc-dd-link">Custom Software & ERP / POS</a></li>
            <li><a href="service-detail.html?service=api-integration-payment-gateways" data-barba-prevent="self" class="svc-dd-link">API & M-Pesa Gateways</a></li>
          </ul>
        </div>

        <!-- 2. NGO & Project Systems -->
        <div class="svc-dd-cat">
          <span class="svc-dd-cat-title">NGO & Project Systems</span>
          <ul class="svc-dd-list">
            <li><a href="service-detail.html?service=ngo-beneficiary-tracking-system" data-barba-prevent="self" class="svc-dd-link">NGO Beneficiary Tracking</a></li>
            <li><a href="service-detail.html?service=me-monitoring-evaluation-platform" data-barba-prevent="self" class="svc-dd-link">M&E Tracking Platform</a></li>
            <li><a href="service-detail.html?service=grant-management-reporting-portal" data-barba-prevent="self" class="svc-dd-link">Grant Management Portal</a></li>
            <li><a href="service-detail.html?service=field-data-collection-mobile-app" data-barba-prevent="self" class="svc-dd-link">Field Data Intake App</a></li>
          </ul>
        </div>

        <!-- 3. Enterprise Systems -->
        <div class="svc-dd-cat">
          <span class="svc-dd-cat-title">Enterprise & Business</span>
          <ul class="svc-dd-list">
            <li><a href="service-detail.html?service=hr-payroll-system" data-barba-prevent="self" class="svc-dd-link">HR & Payroll System</a></li>
            <li><a href="service-detail.html?service=sacco-microfinance-system" data-barba-prevent="self" class="svc-dd-link">SACCO & Microfinance</a></li>
            <li><a href="service-detail.html?service=school-college-management-system" data-barba-prevent="self" class="svc-dd-link">School Management System</a></li>
            <li><a href="service-detail.html?service=inventory-warehouse-management" data-barba-prevent="self" class="svc-dd-link">Inventory & Warehouse</a></li>
          </ul>
        </div>

        <!-- 4. Cybersecurity & Cloud -->
        <div class="svc-dd-cat">
          <span class="svc-dd-cat-title">Cybersecurity & Cloud</span>
          <ul class="svc-dd-list">
            <li><a href="service-detail.html?service=cybersecurity-audit-penetration-testing" data-barba-prevent="self" class="svc-dd-link">Penetration Testing & Audit</a></li>
            <li><a href="service-detail.html?service=data-protection-gdpr-compliance" data-barba-prevent="self" class="svc-dd-link">Kenya DPA Compliance</a></li>
            <li><a href="service-detail.html?service=cctv-biometric-access-control" data-barba-prevent="self" class="svc-dd-link">CCTV & Biometric Access</a></li>
            <li><a href="service-detail.html?service=cloud-migration-hosting" data-barba-prevent="self" class="svc-dd-link">Cloud Migration & Hosting</a></li>
          </ul>
        </div>

        <!-- 5. Data & AI -->
        <div class="svc-dd-cat">
          <span class="svc-dd-cat-title">Data & AI</span>
          <ul class="svc-dd-list">
            <li><a href="service-detail.html?service=business-intelligence-dashboard" data-barba-prevent="self" class="svc-dd-link">BI & Analytics Dashboard</a></li>
            <li><a href="service-detail.html?service=whatsapp-chatbot-ai-automation" data-barba-prevent="self" class="svc-dd-link">WhatsApp AI Chatbot</a></li>
            <li><a href="service-detail.html?service=predictive-analytics-machine-learning" data-barba-prevent="self" class="svc-dd-link">Predictive ML Models</a></li>
            <li><a href="service-detail.html?service=document-digitization-ocr-ai" data-barba-prevent="self" class="svc-dd-link">Document OCR AI</a></li>
          </ul>
        </div>

        <!-- 6. Digital Marketing & Support -->
        <div class="svc-dd-cat">
          <span class="svc-dd-cat-title">Marketing & Support</span>
          <ul class="svc-dd-list">
            <li><a href="service-detail.html?service=social-media-management" data-barba-prevent="self" class="svc-dd-link">Social Media Management</a></li>
            <li><a href="service-detail.html?service=seo-google-ads" data-barba-prevent="self" class="svc-dd-link">SEO & Google Ads</a></li>
            <li><a href="service-detail.html?service=brand-identity-graphic-design" data-barba-prevent="self" class="svc-dd-link">Brand Identity & Design</a></li>
            <li><a href="service-detail.html?service=it-training-coding-bootcamps" data-barba-prevent="self" class="svc-dd-link">IT Training & Bootcamps</a></li>
          </ul>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', dropdownHTML);

  const menu = document.getElementById('services-dropdown-menu');

  // Find all Services nav elements across navbar and menus
  function setupServiceTriggers() {
    const allLinks = document.querySelectorAll('a[href*="section_services"], .secondary_btn[href*="services"], .menu_item[href*="services"]');

    allLinks.forEach(link => {
      // Explicitly exclude back buttons, card read-more links, or inner dropdown links
      if (
        link.classList.contains('svc-back-link') ||
        link.classList.contains('svc-card-action') ||
        link.classList.contains('svc-dd-link') ||
        link.classList.contains('svc-dd-all-link') ||
        link.closest('#services-dropdown-menu') ||
        link.closest('.svc-back-nav')
      ) {
        return;
      }

      // Avoid double binding
      if (link.dataset.hasSvcDropdown) return;
      link.dataset.hasSvcDropdown = 'true';

      // Ensure caret icon ^ / ▾ is rendered next to text
      const textSpan = link.querySelector('.secondary-btn-inner__text') || link;
      if (textSpan && !textSpan.querySelector('.nav-caret')) {
        const caret = document.createElement('span');
        caret.className = 'nav-caret';
        caret.innerHTML = ' ▾';
        textSpan.appendChild(caret);
      }

      // Handle Click event to toggle dropdown
      link.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();

        const isOpen = menu.classList.contains('show');
        if (isOpen) {
          closeDropdown();
        } else {
          openDropdown(link);
        }
      });
    });
  }

  function openDropdown(triggerEl) {
    const rect = triggerEl.getBoundingClientRect();
    
    // Position under trigger if desktop
    if (window.innerWidth > 768) {
      menu.style.top = (rect.bottom + window.scrollY + 8) + 'px';
    }

    menu.classList.add('show');
  }

  function closeDropdown() {
    menu.classList.remove('show');
  }

  // Close when clicking outside
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target) && !e.target.closest('a[href*="services"]')) {
      closeDropdown();
    }
  });

  setupServiceTriggers();
}

if (document.readyState === 'complete' || document.readyState === 'interactive') {
  initServicesDropdown();
} else {
  document.addEventListener('DOMContentLoaded', initServicesDropdown);
}
