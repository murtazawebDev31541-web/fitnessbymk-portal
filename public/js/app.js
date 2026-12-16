// fit_nessbymk - Client Portal Interactive Logic

document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();
  initIntakeForm();
  initProgramCards();
  initAllSliders();
  initWhatsAppWidget();
});

function initProgramCards() {
  let isDragging = false;
  let startX = 0;
  let startY = 0;

  // Allow clicking anywhere on a card to select it (while distinguishing swipe from tap)
  document.querySelectorAll('#programs-grid .program-card').forEach(card => {
    card.addEventListener('pointerdown', (e) => {
      isDragging = false;
      startX = e.clientX;
      startY = e.clientY;
    });

    card.addEventListener('pointermove', (e) => {
      if (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8) {
        isDragging = true;
      }
    });

    card.addEventListener('click', (e) => {
      if (isDragging) return; // Prevent card click trigger on swipe
      if (e.target.closest('.program-btn')) return;
      const btn = card.querySelector('.program-btn');
      if (btn) btn.click();
    });
  });
}

function initAllSliders() {
  initCardSlider({
    gridId: 'programs-grid',
    prevIds: ['programs-prev', 'programs-bottom-prev'],
    nextIds: ['programs-next', 'programs-bottom-next'],
    dotsSelector: '#programs-slider-dots .slider-dot',
    cardSelector: '#programs-grid .program-card'
  });

  initCardSlider({
    gridId: 'showcase-grid',
    prevIds: ['showcase-prev', 'showcase-bottom-prev'],
    nextIds: ['showcase-next', 'showcase-bottom-next'],
    dotsSelector: '#showcase-slider-dots .slider-dot',
    cardSelector: '#showcase-grid .program-card'
  });
}

function initCardSlider({ gridId, prevIds, nextIds, dotsSelector, cardSelector }) {
  const grid = document.getElementById(gridId);
  const prevBtns = prevIds.map(id => document.getElementById(id)).filter(Boolean);
  const nextBtns = nextIds.map(id => document.getElementById(id)).filter(Boolean);
  const dots = document.querySelectorAll(dotsSelector);
  const cards = document.querySelectorAll(cardSelector);

  if (!grid || !cards.length) return;

  let currentIndex = 0;
  let isNavigating = false;

  function updateActiveDot(index) {
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === index);
    });
  }

  function goToSlide(index) {
    if (index < 0) index = cards.length - 1;
    if (index >= cards.length) index = 0;
    currentIndex = index;
    isNavigating = true;

    const targetCard = cards[currentIndex];
    if (targetCard) {
      const gridWidth = grid.clientWidth;
      const cardLeft = targetCard.offsetLeft;
      const cardWidth = targetCard.offsetWidth;
      const scrollTo = cardLeft - (gridWidth - cardWidth) / 2;

      grid.scrollTo({
        left: Math.max(0, scrollTo),
        behavior: 'smooth'
      });
    }

    updateActiveDot(currentIndex);

    setTimeout(() => {
      isNavigating = false;
    }, 450);
  }

  // Prev arrow clicks (handles both floating side arrow and bottom button)
  prevBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      goToSlide(currentIndex - 1);
    });
  });

  // Next arrow clicks (handles both floating side arrow and bottom button)
  nextBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      goToSlide(currentIndex + 1);
    });
  });

  // Dot clicks
  dots.forEach(dot => {
    dot.addEventListener('click', (e) => {
      e.preventDefault();
      const idx = parseInt(dot.dataset.index, 10);
      goToSlide(idx);
    });
  });

  // Track active slide on swipe/scroll
  let scrollTimeout = null;
  grid.addEventListener('scroll', () => {
    if (isNavigating) return;
    if (scrollTimeout) clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(() => {
      const gridCenter = grid.scrollLeft + grid.clientWidth / 2;
      let closestIdx = 0;
      let minDiff = Infinity;
      cards.forEach((card, idx) => {
        const cardCenter = card.offsetLeft + card.offsetWidth / 2;
        const diff = Math.abs(cardCenter - gridCenter);
        if (diff < minDiff) {
          minDiff = diff;
          closestIdx = idx;
        }
      });
      currentIndex = closestIdx;
      updateActiveDot(closestIdx);
    }, 50);
  }, { passive: true });
}

function initMobileNav() {
  const toggle = document.getElementById('nav-toggle');
  const links = document.getElementById('nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      links.classList.toggle('active');
      toggle.classList.toggle('open');
    });
    links.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        links.classList.remove('active');
        toggle.classList.remove('open');
      });
    });
  }
}

// 1. Select Program Helper
window.selectProgram = function(programName, btnElem, event) {
  // Reset all program buttons and cards to default identical appearance
  const allBtns = document.querySelectorAll('.program-btn');
  const allCards = document.querySelectorAll('.program-card');

  allBtns.forEach(btn => {
    btn.classList.remove('btn-primary', 'btn-glow');
    btn.classList.add('btn-outline');
    if (btn.dataset.originalLabel) {
      btn.textContent = btn.dataset.originalLabel;
    }
  });

  allCards.forEach(card => {
    card.classList.remove('selected-program');
  });

  // Activate only the selected card and button upon user click
  let targetBtn = btnElem;
  if (!targetBtn && programName) {
    targetBtn = Array.from(allBtns).find(b => b.getAttribute('onclick')?.includes(programName));
  }

  if (targetBtn) {
    if (!targetBtn.dataset.originalLabel) {
      targetBtn.dataset.originalLabel = targetBtn.textContent;
    }
    targetBtn.classList.remove('btn-outline');
    targetBtn.classList.add('btn-primary', 'btn-glow');

    const parentCard = targetBtn.closest('.program-card');
    if (parentCard) {
      parentCard.classList.add('selected-program');
    }
  }

  // Sync with intake form fields
  const trainingModeElem = document.getElementById('training_mode');
  const goalElem = document.getElementById('fitness_goal');

  if (trainingModeElem) {
    if (programName === 'Online Coaching') trainingModeElem.value = 'Online Coaching';
    else if (programName === 'Physical Gym Training') trainingModeElem.value = 'Physical Gym Training';
    else if (programName === 'Diet Plan Only') trainingModeElem.value = 'Diet Plan Only';
    else if (programName === '12-Week Transformation') trainingModeElem.value = 'Hybrid';
  }

  if (goalElem) {
    if (programName === '12-Week Transformation') {
      goalElem.value = 'Body Recomposition';
    } else if (programName === 'Diet Plan Only') {
      goalElem.value = 'Personal Diet & Nutrition Plan';
    }
  }

  const intakeElem = document.getElementById('intake');
  if (intakeElem) {
    intakeElem.scrollIntoView({ behavior: 'smooth' });
  }
};

// 3. Client Intake Form Submission
function initIntakeForm() {
  const form = document.getElementById('intake-form');
  const submitBtn = document.getElementById('btn-submit-intake');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner"></span> Submitting Assessment...`;

    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    try {
      const response = await fetch('/api/intake', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });

      const resJson = await response.json();

      if (response.ok && resJson.success) {
        showSuccessModal(resJson.client, resJson.storage);
        form.reset();
      } else {
        alert('Submission error: ' + (resJson.error || 'Please check your inputs'));
      }
    } catch (err) {
      console.error('Network / submission error:', err);
      alert('Could not connect to coaching server. Please verify the server is running.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i data-lucide="send" style="width:18px;height:18px;"></i> Submit Client Intake Assessment`;
      if (window.lucide) lucide.createIcons();
    }
  });
}

function showSuccessModal(client, storageType) {
  const modal = document.getElementById('success-modal');
  const summaryBox = document.getElementById('modal-details-summary');
  const whatsappBtn = document.getElementById('btn-whatsapp-chat');

  if (summaryBox) {
    summaryBox.innerHTML = `
      <div style="margin-bottom: 4px;"><strong>Client:</strong> ${client.full_name} (${client.phone})</div>
      <div style="margin-bottom: 4px;"><strong>Target Goal:</strong> <span style="color:var(--primary); font-weight:700;">${client.fitness_goal}</span></div>
      <div style="margin-bottom: 4px;"><strong>Mode:</strong> ${client.training_mode || 'Online Coaching'}</div>
      <div style="margin-bottom: 4px;"><strong>Weight:</strong> ${client.current_weight || 'N/A'} kg &rarr; Target: ${client.target_weight || 'N/A'} kg</div>
    `;
  }

  // Pre-fill WhatsApp message to Coach Murtaza Khan
  if (whatsappBtn) {
    const rawMsg = `Salam Coach Murtaza! I just submitted my client intake assessment on your coaching portal.\n\n*Name:* ${client.full_name}\n*Goal:* ${client.fitness_goal}\n*Current Weight:* ${client.current_weight || 'N/A'} kg\n*Target:* ${client.target_weight || 'N/A'} kg\n*Training Mode:* ${client.training_mode}\n\nLooking forward to working with you!`;
    const cleanPhone = client.phone ? client.phone.replace(/[^0-9]/g, '') : '';
    // Coach Murtaza Official WhatsApp link: 0312-2239413 (923122239413)
    whatsappBtn.href = `https://wa.me/923122239413?text=${encodeURIComponent(rawMsg)}`;
  }

  if (modal) {
    modal.style.display = 'flex';
  }
}

window.closeModal = function() {
  const modal = document.getElementById('success-modal');
  if (modal) {
    modal.style.display = 'none';
  }
};

// 4. Interactive WhatsApp Floating Widget Logic
function initWhatsAppWidget() {
  const widget = document.getElementById('wa-widget');
  const triggerBtn = document.getElementById('wa-trigger-btn');
  const chatCard = document.getElementById('wa-chat-card');
  const closeBtn = document.getElementById('wa-close-btn');
  const unreadBadge = document.querySelector('.wa-unread-badge');

  if (!widget || !triggerBtn || !chatCard) return;

  function openCard() {
    chatCard.classList.add('active');
    triggerBtn.classList.add('chat-open');
    if (unreadBadge) {
      unreadBadge.style.display = 'none';
    }
    const input = document.getElementById('wa-custom-msg');
    if (input) setTimeout(() => input.focus(), 300);
  }

  function closeCard() {
    chatCard.classList.remove('active');
    triggerBtn.classList.remove('chat-open');
  }

  triggerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (chatCard.classList.contains('active')) {
      closeCard();
    } else {
      openCard();
    }
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeCard();
    });
  }

  // Close when clicking outside widget
  document.addEventListener('click', (e) => {
    if (!widget.contains(e.target) && chatCard.classList.contains('active')) {
      closeCard();
    }
  });

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && chatCard.classList.contains('active')) {
      closeCard();
    }
  });
}

window.sendCustomWaMessage = function(e) {
  if (e) e.preventDefault();
  const input = document.getElementById('wa-custom-msg');
  if (!input) return false;
  const val = input.value.trim();
  const defaultText = "Salam Coach Murtaza! I would like to inquire about coaching programs and customized diet plans.";
  const msgToSend = val.length > 0 ? `Salam Coach Murtaza! ${val}` : defaultText;
  const waUrl = `https://wa.me/923122239413?text=${encodeURIComponent(msgToSend)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  input.value = '';
  return false;
};
