// contact-form.js
import { supabase } from './supabase-config.js';

export function initContactForm() {
  const modalHTML = `
    <div id="contact-modal" style="display:none; position:fixed; inset:0; z-index:1000000; background:rgba(0,0,0,0.95); backdrop-filter:blur(15px); display:flex; align-items:center; justify-content:center; opacity:0; transition:opacity 0.4s ease;">
      <div id="contact-content" style="width:90%; max-width:550px; background:#000; border:1px solid #111; border-radius:4px; padding:40px; position:relative; transform:scale(0.95); transition:transform 0.4s ease; box-shadow: 0 40px 100px rgba(0,0,0,0.5);">
        <button id="close-modal" style="position:absolute; top:20px; right:20px; background:none; border:none; color:#fff; font-size:24px; cursor:pointer; opacity:0.3; transition:opacity 0.3s;">&times;</button>
        
        <form id="lead-form">
          <div id="step-1">
            <h2 class="heading-s" style="margin-bottom:20px; letter-spacing:-0.04em;">Project Basics</h2>
            <input type="text" name="client_name" placeholder="Full Name" required style="width:100%; background:#050505; border:1px solid #111; padding:18px; margin-bottom:12px; border-radius:4px; color:#fff; font-family:inherit;">
            <input type="email" name="client_email" placeholder="Email Address" required style="width:100%; background:#050505; border:1px solid #111; padding:18px; margin-bottom:12px; border-radius:4px; color:#fff; font-family:inherit;">
            <input type="text" name="company_name" placeholder="Company Name" style="width:100%; background:#050505; border:1px solid #111; padding:18px; margin-bottom:20px; border-radius:4px; color:#fff; font-family:inherit;">
            <button type="button" onclick="document.getElementById('step-1').style.display='none'; document.getElementById('step-2').style.display='block';" style="width:100%; background:#6366f1; border:none; padding:18px; border-radius:4px; color:#fff; font-weight:bold; cursor:pointer; font-family:inherit; letter-spacing:-0.02em;">Next: Strategy →</button>
          </div>
          
          <div id="step-2" style="display:none;">
            <h2 class="heading-s" style="margin-bottom:20px; letter-spacing:-0.04em;">Strategic Assessment</h2>
            <textarea name="problem_statement" placeholder="What business problem is driving this project?" required style="width:100%; background:#050505; border:1px solid #111; padding:18px; margin-bottom:12px; border-radius:4px; color:#fff; height:80px; font-family:inherit; resize:none;"></textarea>
            <textarea name="goals" placeholder="What does success look like six months after launch?" required style="width:100%; background:#050505; border:1px solid #111; padding:18px; margin-bottom:12px; border-radius:4px; color:#fff; height:80px; font-family:inherit; resize:none;"></textarea>
            <textarea name="target_audience" placeholder="Who is your target audience and what are their needs?" required style="width:100%; background:#050505; border:1px solid #111; padding:18px; margin-bottom:15px; border-radius:4px; color:#fff; height:80px; font-family:inherit; resize:none;"></textarea>
            <div style="display:flex; gap:10px;">
              <button type="button" onclick="document.getElementById('step-2').style.display='none'; document.getElementById('step-1').style.display='block';" style="flex:1; background:#111; border:none; padding:18px; border-radius:4px; color:#fff; cursor:pointer; font-family:inherit;">Back</button>
              <button type="button" onclick="document.getElementById('step-2').style.display='none'; document.getElementById('step-3').style.display='block';" style="flex:2; background:#6366f1; border:none; padding:18px; border-radius:4px; color:#fff; font-weight:bold; cursor:pointer; font-family:inherit;">Next: Logistics →</button>
            </div>
          </div>
          
          <div id="step-3" style="display:none;">
            <h2 class="heading-s" style="margin-bottom:20px; letter-spacing:-0.04em;">Final Details</h2>
            <select name="budget_range" style="width:100%; background:#050505; border:1px solid #111; padding:18px; margin-bottom:12px; border-radius:4px; color:#fff; font-family:inherit; appearance:none;">
              <option value="" disabled selected>Select Budget Range</option>
              <option value="5k-10k">Kes5k - Kes10k</option>
              <option value="10k-25k">Kes10k - Kes25k</option>
              <option value="25k-50k">Kes25k - Kes50k</option>
              <option value="50k-75k">Kes50k - Kes75k</option>
              <option value="75k+">Kes75k+</option>
            </select>
            <input type="text" name="timeline" placeholder="Expected Timeline (e.g. 3 months)" style="width:100%; background:#050505; border:1px solid #111; padding:18px; margin-bottom:20px; border-radius:4px; color:#fff; font-family:inherit;">
            <div style="display:flex; gap:10px;">
              <button type="button" onclick="document.getElementById('step-3').style.display='none'; document.getElementById('step-2').style.display='block';" style="flex:1; background:#111; border:none; padding:18px; border-radius:4px; color:#fff; cursor:pointer; font-family:inherit;">Back</button>
              <button type="submit" id="submit-lead" style="flex:2; background:#fff; border:none; padding:18px; border-radius:4px; color:#000; font-weight:bold; cursor:pointer; font-family:inherit; letter-spacing:-0.02em;">Submit Inquiry →</button>
            </div>
          </div>
        </form>
        
        <div id="success-message" style="display:none; text-align:center; padding:40px 0;">
          <h2 class="heading-s" style="color:#6366f1; margin-bottom:15px; letter-spacing:-0.04em;">Inquiry Received</h2>
          <p class="paragraph-m" style="opacity:0.7; line-height:1.5;">Thank you for your strategy submission. Our team is reviewing your project requirements and will reach out with a formal proposal shortly.</p>
          <button id="finish-btn" style="margin-top:30px; background:#111; border:none; padding:12px 40px; border-radius:4px; color:#fff; cursor:pointer; font-family:inherit;">Close</button>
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
    modal.style.display = 'flex';
    setTimeout(() => {
      modal.style.opacity = '1';
      content.style.transform = 'scale(1)';
    }, 10);
  }

  function closeModal() {
    modal.style.opacity = '0';
    content.style.transform = 'scale(0.9)';
    setTimeout(() => {
      modal.style.display = 'none';
      form.style.display = 'block';
      successMsg.style.display = 'none';
      form.reset();
      document.getElementById('step-1').style.display = 'block';
      document.getElementById('step-2').style.display = 'none';
      document.getElementById('step-3').style.display = 'none';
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
    submitBtn.disabled = true;
    submitBtn.textContent = 'Processing...';

    const formData = new FormData(form);
    const leadData = Object.fromEntries(formData.entries());

    const { error } = await supabase
      .from('tedora_leads')
      .insert([leadData]);

    if (error) {
      console.error('Error submitting lead:', error);
      alert('Error submitting inquiry. Please try again.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Generate Proposal →';
    } else {
      form.style.display = 'none';
      successMsg.style.display = 'block';
    }
  };
}

// Window globally exposed for the HTML buttons if needed
window.openTedoraContact = () => {
  const modal = document.getElementById('contact-modal');
  if (modal) {
    modal.style.display = 'flex';
    setTimeout(() => {
      modal.style.opacity = '1';
      document.getElementById('contact-content').style.transform = 'scale(1)';
    }, 10);
  }
};
