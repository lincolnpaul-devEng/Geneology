// contact-form.js
import { supabase } from './supabase-config.js';

export function initContactForm() {
  const modalHTML = `
    <style>
      #contact-modal {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 1000000;
        background: rgba(0,0,0,0.85);
        backdrop-filter: blur(20px) saturate(180%);
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.5s cubic-bezier(0.16, 1, 0.3, 1);
      }
      #contact-modal.open {
        opacity: 1;
      }
      #contact-content {
        width: 95%;
        max-width: 600px;
        background: #0a0a0a;
        border: 1px solid rgba(255,255,255,0.05);
        border-radius: 24px;
        padding: 60px 40px 40px;
        position: relative;
        transform: translateY(20px) scale(0.98);
        transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        box-shadow: 0 50px 100px -20px rgba(0,0,0,0.5);
      }
      #contact-modal.open #contact-content {
        transform: translateY(0) scale(1);
      }
      #close-modal {
        position: absolute;
        top: 30px;
        right: 30px;
        background: rgba(255,255,255,0.05);
        border: 1px solid rgba(255,255,255,0.1);
        color: #fff;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.3s;
        font-size: 20px;
        line-height: 1;
      }
      #close-modal:hover {
        background: rgba(255,255,255,0.1);
        transform: rotate(90deg);
      }
      .contact-form-input, .contact-form-textarea, .contact-form-select {
        width: 100%;
        background: rgba(255,255,255,0.03);
        border: 1px solid rgba(255,255,255,0.08);
        padding: 20px;
        margin-bottom: 20px;
        border-radius: 12px;
        color: #fff;
        font-family: inherit;
        font-size: 16px;
        transition: all 0.3s;
      }
      .contact-form-input:focus, .contact-form-textarea:focus, .contact-form-select:focus {
        border-color: #6366f1;
        background: rgba(255,255,255,0.05);
        outline: none;
        box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.1);
      }
      .contact-form-textarea {
        height: 120px;
        resize: vertical;
      }
      .contact-form-button {
        background: #6366f1;
        border: none;
        padding: 20px 32px;
        border-radius: 12px;
        color: #fff;
        font-weight: 600;
        cursor: pointer;
        font-family: inherit;
        font-size: 16px;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
      }
      .contact-form-button:hover {
        background: #4f46e5;
        transform: translateY(-2px);
        box-shadow: 0 10px 20px -10px rgba(99, 102, 241, 0.5);
      }
      .contact-form-button.secondary {
        background: rgba(255,255,255,0.05);
        color: #fff;
      }
      .contact-form-button.secondary:hover {
        background: rgba(255,255,255,0.1);
      }
      .contact-form-button.submit {
        background: #fff;
        color: #000;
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
        gap: 16px;
        margin-top: 20px;
      }
      .button-group .contact-form-button {
        flex: 1;
      }
      #contact-modal .heading-s {
        font-family: var(--typography--heading-style, sans-serif);
        font-size: 32px;
        margin-bottom: 30px;
        letter-spacing: -0.04em;
        font-weight: 500;
        color: #fff;
      }
      #success-message {
        display: none;
        text-align: center;
        padding: 60px 20px;
      }
      .contact-modal-socials {
        margin-top: 40px;
        padding-top: 40px;
        border-top: 1px solid rgba(255,255,255,0.05);
        display: flex;
        justify-content: center;
        gap: 24px;
      }
      .social-link-item {
        opacity: 0.5;
        transition: all 0.3s;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .social-link-item:hover {
        opacity: 1;
        transform: translateY(-2px);
      }
      .social-link-item img {
        width: 24px;
        height: 24px;
      }

    </style>
    <div id="contact-modal">
      <div id="contact-content">
        <button id="close-modal">&times;</button>
        
        <form id="lead-form">
          <div id="step-1">
            <h2 class="heading-s">Project Basics</h2>
            <input type="text" name="client_name" placeholder="Full Name" required class="contact-form-input">
            <input type="email" name="client_email" placeholder="Email Address" required class="contact-form-input">
            <input type="text" name="company_name" placeholder="Company Name" class="contact-form-input" style="margin-bottom: 20px;">
            <button type="button" onclick="document.getElementById('step-1').style.display='none'; document.getElementById('step-2').style.display='block';" class="contact-form-button">Next: Strategy →</button>
          </div>
          
          <div id="step-2" style="display:none;">
            <h2 class="heading-s">Strategic Assessment</h2>
            <textarea name="problem_statement" placeholder="What business problem is driving this project?" required class="contact-form-textarea"></textarea>
            <textarea name="goals" placeholder="What does success look like six months after launch?" required class="contact-form-textarea"></textarea>
            <textarea name="target_audience" placeholder="Who is your target audience and what are their needs?" required class="contact-form-textarea" style="margin-bottom: 15px;"></textarea>
            <div class="button-group">
              <button type="button" onclick="document.getElementById('step-2').style.display='none'; document.getElementById('step-1').style.display='block';" class="contact-form-button secondary">Back</button>
              <button type="button" onclick="document.getElementById('step-2').style.display='none'; document.getElementById('step-3').style.display='block';" class="contact-form-button primary">Next: Logistics →</button>
            </div>
          </div>
          
          <div id="step-3" style="display:none;">
            <h2 class="heading-s">Final Details</h2>
            <select name="budget_range" class="contact-form-select">
              <option value="" disabled selected>Select Budget Range</option>
              <option value="5k-10k">Kes5k - Kes10k</option>
              <option value="10k-25k">Kes10k - Kes25k</option>
              <option value="25k-50k">Kes25k - Kes50k</option>
              <option value="50k-75k">Kes50k - Kes75k</option>
              <option value="75k+">Kes75k+</option>
            </select>
            <input type="text" name="timeline" placeholder="Expected Timeline (e.g. 3 months)" class="contact-form-input" style="margin-bottom: 20px;">
            <div class="button-group">
              <button type="button" onclick="document.getElementById('step-3').style.display='none'; document.getElementById('step-2').style.display='block';" class="contact-form-button secondary">Back</button>
              <button type="submit" id="submit-lead" class="contact-form-button submit primary">Submit Inquiry →</button>
            </div>
            <div id="form-error" class="error-message"></div>
          </div>
        </form>
        
        <div id="success-message">
          <h2 class="heading-s" style="color: #6366f1;">Inquiry Received</h2>
          <p class="paragraph-m">Thank you for your strategy submission. Our team is reviewing your project requirements and will reach out with a formal proposal shortly.</p>
          <button id="finish-btn" class="contact-form-button" style="margin: 30px auto 0;">Close</button>
        </div>

        <div class="contact-modal-socials">
          <a href="https://www.linkedin.com/in/lincoln-paul-696413323/" target="_blank" class="social-link-item">
            <img src="/assets/logos/linkedin.png" alt="LinkedIn">
          </a>
          <a href="https://www.facebook.com/lincoln.paul.942003" target="_blank" class="social-link-item">
            <img src="/assets/logos/facebook.png" alt="Facebook">
          </a>
          <a href="https://www.youtube.com/@maujih-tech" target="_blank" class="social-link-item">
            <img src="/assets/logos/youtube.png" alt="YouTube">
          </a>
          <a href="https://instagram.com/lincolnpaul/" target="_blank" class="social-link-item">
            <img src="/assets/logos/instagram.png" alt="Instagram" style="filter: invert(1);">
          </a>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHTML);

  const modal = document.getElementById('contact-modal');
  const content = document.getElementById('contact-content');
  const closeBtn = document.getElementById('close-modal');
  const finishBtn = document.getElementById('finish-btn');
  const form = document.getElementById('lead-form');
  const successMsg = document.getElementById('success-message');

  window.openContactForm = (e) => {
    if (e) e.preventDefault();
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
      document.getElementById('step-1').style.display = 'block';
      document.getElementById('step-2').style.display = 'none';
      document.getElementById('step-3').style.display = 'none';
      document.getElementById('form-error').style.display = 'none';
    }, 400);
  }

  closeBtn.onclick = closeModal;
  finishBtn.onclick = closeModal;

  window.onclick = (event) => {
    if (event.target == modal) closeModal();
  };

  // Robust Global Interception
  document.addEventListener('click', (e) => {
    const target = e.target.closest('a, button');
    if (!target) return;

    const text = target.textContent.trim().toLowerCase();
    const href = target.getAttribute('href') || '';

    // Fuzzy match for contact-related buttons
    const isContactTrigger =
      text.includes('contact') ||
      text.includes('get in touch') ||
      text.includes('collaboration') ||
      href.startsWith('mailto:') ||
      target.hasAttribute('data-contact-trigger');

    if (isContactTrigger) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      window.openContactForm();
    }
  }, true); // Capture phase ensures we win against other listeners

  form.onsubmit = async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('submit-lead');
    const errorDiv = document.getElementById('form-error');

    // Reset error state
    errorDiv.style.display = 'none';
    errorDiv.textContent = '';

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    const formData = new FormData(form);
    const leadData = Object.fromEntries(formData.entries());

    try {
      // Create timeout promise
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Request timed out')), 15000);
      });

      const insertPromise = supabase
        .from('tedora_leads')
        .insert([leadData]);

      const { error } = await Promise.race([insertPromise, timeoutPromise]);

      if (error) {
        throw error;
      }

      // Success
      form.style.display = 'none';
      successMsg.style.display = 'block';

    } catch (error) {
      console.error('Error submitting lead:', error);

      let errorMessage = 'An unexpected error occurred. Please try again.';

      if (error.message === 'Request timed out') {
        errorMessage = 'Request timed out. Please check your connection and try again.';
      } else if (error.message) {
        if (error.message.includes('duplicate key') || error.message.includes('unique constraint')) {
          errorMessage = 'This email has already been submitted. Please use a different email or contact us directly.';
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
          errorMessage = 'Network error. Please check your internet connection and try again.';
        } else if (error.message.includes('validation') || error.message.includes('required')) {
          errorMessage = 'Please fill in all required fields correctly.';
        } else {
          errorMessage = 'Failed to submit inquiry. Please try again or contact us directly.';
        }
      }

      errorDiv.textContent = errorMessage;
      errorDiv.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Inquiry →';
    }
  };
}

// Window globally exposed for the HTML buttons if needed
window.openTedoraContact = () => {
  const modal = document.getElementById('contact-modal');
  if (modal) {
    modal.style.display = 'flex';
    setTimeout(() => {
      modal.classList.add('open');
    }, 10);
  }
};
