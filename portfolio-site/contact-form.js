// contact-form.js
import { supabase } from './supabase-config.js';

export function initContactForm() {
  // Prevent duplicate injection
  if (document.getElementById('contact-modal')) return;

  const modalHTML = `
    <style>
      #contact-modal {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 1000000;
        background: rgba(8, 12, 10, 0.88);
        backdrop-filter: blur(20px) saturate(180%);
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      }
      #contact-modal.open {
        opacity: 1;
      }
      #contact-content {
        width: 95%;
        max-width: 620px;
        background: #0f1411;
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 20px;
        padding: 44px 36px 36px;
        position: relative;
        transform: translateY(20px) scale(0.98);
        transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        box-shadow: 0 40px 90px -15px rgba(0,0,0,0.7);
        color: #ffffff;
      }
      #contact-modal.open #contact-content {
        transform: translateY(0) scale(1);
      }
      #close-modal {
        position: absolute;
        top: 24px;
        right: 24px;
        background: rgba(255,255,255,0.08);
        border: 1px solid rgba(255,255,255,0.15);
        color: #ffffff;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.25s ease;
        font-size: 20px;
        line-height: 1;
      }
      #close-modal:hover {
        background: var(--brand-brown, #891A20);
        border-color: var(--brand-brown, #891A20);
        transform: rotate(90deg);
      }
      .trust-banner-strip {
        background: linear-gradient(90deg, rgba(137, 26, 32, 0.2) 0%, rgba(137, 26, 32, 0.05) 100%);
        border: 1px solid rgba(137, 26, 32, 0.3);
        border-radius: 10px;
        padding: 10px 14px;
        margin-bottom: 24px;
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 0.8rem;
        color: #e5c2c4;
        font-weight: 600;
      }
      .trust-service-context {
        display: none;
        background: #891A20;
        color: #ffffff;
        padding: 4px 12px;
        border-radius: 4px;
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.5px;
        text-transform: uppercase;
        margin-bottom: 16px;
      }
      .contact-form-input, .contact-form-textarea, .contact-form-select {
        width: 100%;
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.12);
        padding: 16px;
        margin-bottom: 16px;
        border-radius: 10px;
        color: #ffffff;
        font-family: inherit;
        font-size: 15px;
        transition: all 0.25s ease;
      }
      .contact-form-input:focus, .contact-form-textarea:focus, .contact-form-select:focus {
        border-color: #891A20;
        background: rgba(255,255,255,0.07);
        outline: none;
        box-shadow: 0 0 0 3px rgba(137, 26, 32, 0.25);
      }
      .contact-form-textarea {
        height: 110px;
        resize: vertical;
      }
      .contact-form-button {
        background: #891A20;
        border: none;
        padding: 16px 28px;
        border-radius: 10px;
        color: #ffffff;
        font-weight: 700;
        cursor: pointer;
        font-family: inherit;
        font-size: 15px;
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
      }
      .contact-form-button:hover {
        background: #a02128;
        transform: translateY(-2px);
        box-shadow: 0 10px 20px -5px rgba(137, 26, 32, 0.4);
      }
      .contact-form-button.secondary {
        background: rgba(255,255,255,0.08);
        color: #ffffff;
      }
      .contact-form-button.secondary:hover {
        background: rgba(255,255,255,0.15);
      }
      .contact-form-button.submit {
        background: #ffffff;
        color: #0b140e;
        font-weight: 800;
      }
      .contact-form-button.submit:hover {
        background: #f0f0f0;
      }
      .contact-form-button:disabled {
        opacity: 0.6;
        cursor: not-allowed;
        transform: none !important;
      }
      .button-group {
        display: flex;
        gap: 12px;
        margin-top: 16px;
      }
      .button-group .contact-form-button {
        flex: 1;
      }
      #contact-modal .heading-s {
        font-family: 'Syne', sans-serif;
        font-size: 26px;
        margin-bottom: 20px;
        letter-spacing: -0.02em;
        font-weight: 700;
        color: #ffffff;
      }
      #success-message {
        display: none;
        text-align: center;
        padding: 30px 10px;
      }
      .next-steps-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 12px;
        margin: 24px 0;
        text-align: left;
      }
      .next-step-box {
        background: rgba(255,255,255,0.04);
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 8px;
        padding: 12px;
        font-size: 0.8rem;
      }
      .next-step-box span {
        display: block;
        color: #891A20;
        font-weight: 700;
        margin-bottom: 4px;
      }
      .contact-modal-socials {
        margin-top: 28px;
        padding-top: 20px;
        border-top: 1px solid rgba(255,255,255,0.08);
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 20px;
        font-size: 0.8rem;
        color: rgba(255,255,255,0.6);
      }
      .error-message {
        color: #ff6b6b;
        font-size: 0.85rem;
        margin-top: 10px;
        display: none;
      }
    </style>

    <div id="contact-modal">
      <div id="contact-content">
        <button id="close-modal">&times;</button>

        <div class="trust-banner-strip">
          <span>🔒</span>
          <div>Encrypted & Confidential Strategy Assessment • Response within 24 hours</div>
        </div>

        <div class="trust-service-context" id="svc-ctx-badge"></div>
        
        <form id="lead-form">
          <div id="step-1">
            <h2 class="heading-s">1. Contact & Organization</h2>
            <input type="text" name="client_name" placeholder="Your Full Name *" required class="contact-form-input">
            <input type="email" name="client_email" placeholder="Corporate Email Address *" required class="contact-form-input">
            <input type="text" name="company_name" placeholder="Company or NGO Name" class="contact-form-input">
            <input type="tel" name="phone_number" placeholder="Phone / WhatsApp (Optional)" class="contact-form-input" style="margin-bottom: 20px;">
            <button type="button" id="btn-to-step2" class="contact-form-button" style="width: 100%;">Next: Strategy Requirements →</button>
          </div>
          
          <div id="step-2" style="display:none;">
            <h2 class="heading-s">2. Project Objectives & Scope</h2>
            <textarea name="problem_statement" placeholder="What key business or technical challenge are you looking to solve? *" required class="contact-form-textarea"></textarea>
            <textarea name="goals" placeholder="What specific features, deliverables, or success metrics do you expect? *" required class="contact-form-textarea"></textarea>
            <textarea name="target_audience" placeholder="Target audience or key internal stakeholders *" required class="contact-form-textarea" style="margin-bottom: 15px;"></textarea>
            <div class="button-group">
              <button type="button" id="btn-back-step1" class="contact-form-button secondary">← Back</button>
              <button type="button" id="btn-to-step3" class="contact-form-button">Next: Logistics & Budget →</button>
            </div>
          </div>
          
          <div id="step-3" style="display:none;">
            <h2 class="heading-s">3. Proposal Logistics</h2>
            <select name="budget_range" class="contact-form-select" required>
              <option value="" disabled selected>Select Estimated Budget Range *</option>
              <option value="5k-10k">KES 50,000 – KES 100,000 (~$500 – $1k)</option>
              <option value="10k-25k">KES 100,000 – KES 250,000 (~$1k – $2.5k)</option>
              <option value="25k-50k">KES 250,000 – KES 500,000 (~$2.5k – $5k)</option>
              <option value="50k-75k">KES 500,000 – KES 750,000 (~$5k – $7.5k)</option>
              <option value="75k+">KES 750,000+ Enterprise (~$7.5k+)</option>
            </select>
            <input type="text" name="timeline" placeholder="Target Launch Date / Timeline (e.g. 4 weeks)" class="contact-form-input" style="margin-bottom: 20px;">
            <div class="button-group">
              <button type="button" id="btn-back-step2" class="contact-form-button secondary">← Back</button>
              <button type="submit" id="submit-lead" class="contact-form-button submit">Submit & Request Proposal →</button>
            </div>
            <div id="form-error" class="error-message"></div>
          </div>
        </form>
        
        <div id="success-message">
          <h2 class="heading-s" style="color: #ffffff; margin-bottom: 10px;">Inquiry & Strategy Logged ✓</h2>
          <p style="color: rgba(255,255,255,0.85); font-size: 0.98rem; line-height: 1.6;">Thank you. Your strategy request has been submitted to Tedora Limited engineers.</p>

          <div class="next-steps-grid">
            <div class="next-step-box">
              <span>Step 1</span>
              Lead scored & assigned to Lead Systems Architect
            </div>
            <div class="next-step-box">
              <span>Step 2</span>
              Scope & NDA evaluated in our digital portal
            </div>
            <div class="next-step-box">
              <span>Step 3</span>
              Formal proposal & SOW dispatched via Email/WhatsApp
            </div>
          </div>

          <button id="finish-btn" class="contact-form-button" style="margin: 20px auto 0; width: 100%; justify-content: center;">Return to Website</button>
        </div>

        <div class="contact-modal-socials">
          <span>Direct Contact: contact@tedoraltd.com • +254 706 353 253</span>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHTML);

  const modal = document.getElementById('contact-modal');
  const closeBtn = document.getElementById('close-modal');
  const finishBtn = document.getElementById('finish-btn');
  const form = document.getElementById('lead-form');
  const successMsg = document.getElementById('success-message');
  const badgeEl = document.getElementById('svc-ctx-badge');

  // Step Nav Controls
  const step1 = document.getElementById('step-1');
  const step2 = document.getElementById('step-2');
  const step3 = document.getElementById('step-3');

  document.getElementById('btn-to-step2').onclick = () => {
    const name = form.querySelector('[name="client_name"]').value.trim();
    const email = form.querySelector('[name="client_email"]').value.trim();
    if (!name || !email) {
      alert('Please fill in your name and email address to proceed.');
      return;
    }
    step1.style.display = 'none';
    step2.style.display = 'block';
  };

  document.getElementById('btn-back-step1').onclick = () => {
    step2.style.display = 'none';
    step1.style.display = 'block';
  };

  document.getElementById('btn-to-step3').onclick = () => {
    const prob = form.querySelector('[name="problem_statement"]').value.trim();
    const goals = form.querySelector('[name="goals"]').value.trim();
    if (!prob || !goals) {
      alert('Please briefly describe your project problem and goals.');
      return;
    }
    step2.style.display = 'none';
    step3.style.display = 'block';
  };

  document.getElementById('btn-back-step2').onclick = () => {
    step3.style.display = 'none';
    step2.style.display = 'block';
  };

  window.openContactForm = (e, serviceTitle) => {
    if (e && e.preventDefault) e.preventDefault();

    // Check if service context exists
    const contextTitle = serviceTitle || (document.getElementById('detail-title') ? document.getElementById('detail-title').textContent : null);
    if (contextTitle && badgeEl) {
      badgeEl.textContent = `Requesting Proposal: ${contextTitle}`;
      badgeEl.style.display = 'inline-block';
    } else if (badgeEl) {
      badgeEl.style.display = 'none';
    }

    modal.style.display = 'flex';
    setTimeout(() => {
      modal.classList.add('open');
    }, 10);
  };

  function closeModal() {
    modal.classList.remove('open');
    setTimeout(() => {
      modal.style.display = 'none';
      form.style.display = 'block';
      successMsg.style.display = 'none';
      form.reset();
      step1.style.display = 'block';
      step2.style.display = 'none';
      step3.style.display = 'none';
      document.getElementById('form-error').style.display = 'none';
    }, 400);
  }

  closeBtn.onclick = closeModal;
  finishBtn.onclick = closeModal;

  window.onclick = (event) => {
    if (event.target === modal) closeModal();
  };

  // Robust Global Interception across entire website
  document.addEventListener('click', (e) => {
    const target = e.target.closest('a, button');
    if (!target) return;

    const text = target.textContent.trim().toLowerCase();
    const href = target.getAttribute('href') || '';
    const id = target.id || '';

    // High-precision match for proposal, engagement, contact, and mailto triggers
    const isContactTrigger =
      text.includes('proposal') ||
      text.includes('engagement') ||
      text.includes('collaboration') ||
      text.includes('get in touch') ||
      text.includes('contact') ||
      id === 'btn-proposal' ||
      id === 'sidebar-cta-btn' ||
      href.startsWith('mailto:') ||
      target.hasAttribute('data-contact-trigger');

    if (isContactTrigger) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      const serviceTitle = document.getElementById('detail-title') ? document.getElementById('detail-title').textContent : null;
      window.openContactForm(e, serviceTitle);
    }
  }, true); // Capture phase ensures we intercept before navigation

  // Form Submission
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('submit-lead');
    const errorDiv = document.getElementById('form-error');

    errorDiv.style.display = 'none';
    errorDiv.textContent = '';

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting Lead & Scopes...';

    const formData = new FormData(form);
    const leadData = Object.fromEntries(formData.entries());

    try {
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Request timed out')), 15000);
      });

      const insertPromise = supabase
        .from('tedora_leads')
        .insert([leadData]);

      const { error } = await Promise.race([insertPromise, timeoutPromise]);

      if (error) throw error;

      form.style.display = 'none';
      successMsg.style.display = 'block';

    } catch (error) {
      console.error('Error submitting lead:', error);
      let errorMessage = 'Failed to submit inquiry. Please check your internet connection or email contact@tedoraltd.com directly.';
      if (error.message === 'Request timed out') {
        errorMessage = 'Request timed out. Please check your connection and try again.';
      }
      errorDiv.style.display = 'block';
      errorDiv.textContent = errorMessage;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit & Request Proposal →';
    }
  };
}

// Auto-initialize if DOM is ready
if (document.readyState === 'complete' || document.readyState === 'interactive') {
  initContactForm();
} else {
  document.addEventListener('DOMContentLoaded', initContactForm);
}
