/**
 * Guest Wish Submission Logic — index.html
 */
(function () {
  'use strict';

  window.initStarfield('starfield-canvas', {
    density: 9500,
    minStars: 60,
    maxStars: 130
  });

  const store = window.PectStore.init();

  const formCard = document.getElementById('form-card');
  const successCard = document.getElementById('success-card');
  const form = document.getElementById('wish-form');
  const inputName = document.getElementById('input-name');
  const inputGen = document.getElementById('input-gen');
  const inputMessage = document.getElementById('input-message');
  const charCount = document.getElementById('char-count');
  const formError = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');
  const btnText = submitBtn.querySelector('.btn-text');

  const successDesc = document.getElementById('success-desc');
  const previewMessage = document.getElementById('preview-message');
  const previewName = document.getElementById('preview-name');
  const previewGen = document.getElementById('preview-gen');
  const sendAnotherBtn = document.getElementById('send-another-btn');

  const MAX_LEN = 180;
  let isSubmitting = false;

  function showError(msg) {
    formError.textContent = msg;
    formError.hidden = false;
  }

  function clearError() {
    formError.textContent = '';
    formError.hidden = true;
  }

  function updateCounter() {
    const len = inputMessage.value.length;
    charCount.textContent = len + ' / ' + MAX_LEN;
    charCount.classList.toggle('near-limit', len >= MAX_LEN - 20);
  }

  inputMessage.addEventListener('input', () => {
    updateCounter();
    clearError();
  });

  inputName.addEventListener('input', clearError);
  inputGen.addEventListener('input', clearError);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const name = inputName.value.trim();
    const gen = inputGen.value.trim();
    const message = inputMessage.value.trim();

    if (!name) {
      showError('Vui lòng nhập Họ và tên của bạn nhé!');
      inputName.focus();
      return;
    }
    if (!gen) {
      showError('Vui lòng cho biết bạn F bao nhiêu nhé! (VD: F5, F10, Khách mời...)');
      inputGen.focus();
      return;
    }
    if (!message) {
      showError('Hãy viết đôi lời chúc gửi tới PECT 11 tuổi nhé!');
      inputMessage.focus();
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    btnText.textContent = 'Đang gửi lên màn hình LED...';
    clearError();

    try {
      const saved = await store.addWish({ name, gen, message });

      previewMessage.textContent = '“' + saved.message + '”';
      previewName.textContent = saved.name;
      previewGen.textContent = saved.gen;

      if (saved.status === 'pending') {
        successDesc.textContent =
          'Lời chúc của bạn đã được ghi nhận và sẽ xuất hiện trên màn hình LED trong giây lát!';
      } else {
        successDesc.textContent =
          'Lời chúc của bạn đã xuất hiện trên màn hình LED. Hãy ngước nhìn lên sân khấu nhé!';
      }

      formCard.hidden = true;
      successCard.hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error(err);
      showError('Có lỗi kết nối, bạn vui lòng thử gửi lại nhé!');
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      btnText.textContent = 'Gửi lời chúc lên màn hình LED';
    }
  });

  sendAnotherBtn.addEventListener('click', () => {
    inputMessage.value = '';
    updateCounter();
    clearError();
    successCard.hidden = true;
    formCard.hidden = false;
    inputMessage.focus();
  });

  updateCounter();
})();
