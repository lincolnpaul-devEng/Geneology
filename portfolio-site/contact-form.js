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
        background: rgba(0,0,0,0.95);
        backdrop-filter: blur(15px);
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.4s ease;
      }
      #contact-modal.open {
        opacity: 1;
      }
      #contact-content {
        width: 90%;
        max-width: 550px;
        background: #000;
        border: 1px solid #111;
        border-radius: 4px;
        padding: 40px;
        position: relative;
        transform: scale(0.95);
        transition: transform 0.4s ease;
        box-shadow: 0 40px 100px rgba(0,0,0,0.5);
      }
      #contact-modal.open #contact-content {
        transform: scale(1);
      }
      #close-modal {
        position: absolute;
        top: 20px;
        right: 20px;
        background: none;
        border: none;
        color: #fff;
        font-size: 24px;
        cursor: pointer;
        opacity: 0.3;
        transition: opacity 0.3s;
      }
      #close-modal:hover {
        opacity: 1;
      }
      .contact-form-input {
        width: 100%;
        background: #050505;
        border: 1px solid #111;
        padding: 18px;
        margin-bottom: 12px;
        border-radius: 4px;
        color: #fff;
        font-family: inherit;
      }
      .contact-form-textarea {
        width: 100%;
        background: #050505;
        border: 1px solid #111;
        padding: 18px;
        margin-bottom: 12px;
        border-radius: 4px;
        color: #fff;
        height: 80px;
        font-family: inherit;
        resize: none;
      }
      .contact-form-select {
        width: 100%;
        background: #050505;
        border: 1px solid #111;
        padding: 18px;
        margin-bottom: 12px;
        border-radius: 4px;
        color: #fff;
        font-family: inherit;
        appearance: none;
      }
      .contact-form-button {
        background: #6366f1;
        border: none;
        padding: 18px;
        border-radius: 4px;
        color: #fff;
        font-weight: bold;
        cursor: pointer;
        font-family: inherit;
        letter-spacing: -0.02em;
        transition: background 0.3s;
      }
      .contact-form-button:hover {
        background: #4f46e5;
      }
      .contact-form-button.secondary {
        background: #111;
      }
      .contact-form-button.secondary:hover {
        background: #222;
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
      }
      .button-group {
        display: flex;
        gap: 10px;
      }
      .button-group .contact-form-button {
        flex: 1;
      }
      .button-group .contact-form-button.primary {
        flex: 2;
      }
      .heading-s {
        margin-bottom: 20px;
        letter-spacing: -0.04em;
      }
      #success-message {
        display: none;
        text-align: center;
        padding: 40px 0;
      }
      #success-message h2 {
        color: #6366f1;
        margin-bottom: 15px;
        letter-spacing: -0.04em;
      }
      #success-message p {
        opacity: 0.7;
        line-height: 1.5;
      }
      #finish-btn {
        margin-top: 30px;
        background: #111;
        border: none;
        padding: 12px 40px;
        border-radius: 4px;
        color: #fff;
        cursor: pointer;
        font-family: inherit;
      }
      #finish-btn:hover {
        background: #222;
      }
      .error-message {
        color: #ef4444;
        font-size: 14px;
        margin-top: -8px;
        margin-bottom: 12px;
        display: none;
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
          <h2 class="heading-s">Inquiry Received</h2>
          <p class="paragraph-m">Thank you for your strategy submission. Our team is reviewing your project requirements and will reach out with a formal proposal shortly.</p>
          <button id="finish-btn">Close</button>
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

  function openModal(e) {
    if (e) e.preventDefault();
    modal.classList.add('open');
    setTimeout(() => {
      modal.style.display = 'flex';
    }, 10);
  }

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

  // Find all Get in touch buttons
  document.querySelectorAll('a, button').forEach(el => {
    const text = el.textContent.toLowerCase();
    if (text.includes('get in touch') || text.includes('collaboration') || el.dataset.contactTrigger) {
      el.href = 'javascript:void(0)';
      el.onclick = openModal;
    }
  });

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
    modal.classList.add('open');
    setTimeout(() => {
      modal.style.display = 'flex';
    }, 10);
  }
};
