import { decodeBase64, isInEditor, createOptimizedPicture } from '../../scripts/scripts.js';

// Rich text fields are saved as base64-encoded HTML. A caption saved before its field became
// rich text is plain text, so anything that does not decode to markup is shown as it came.
function captionHtml(cell) {
  const raw = cell?.textContent?.trim();
  if (!raw) return '';
  try {
    const bytes = Uint8Array.from(atob(raw), (char) => char.charCodeAt(0));
    const html = new TextDecoder('utf-8', { fatal: true }).decode(bytes).trim();
    if (html.startsWith('<')) return html;
  } catch (e) {
    // not base64-encoded markup: plain text
  }
  const escaped = document.createElement('div');
  escaped.textContent = raw;
  return escaped.innerHTML;
}

function handleImage(imageElement) {
  if (!imageElement) return '';
  const img = imageElement.children[0];
  const title = imageElement.children[1];
  const desc = imageElement.children[2];
  const titleText = title?.textContent.trim();
  const descHtml = captionHtml(desc);

  title?.remove();
  desc?.remove();

  const pictureElement = img?.querySelector('picture');
  if (!pictureElement) return imageElement.outerHTML;

  const pic = createOptimizedPicture(pictureElement);
  pictureElement.replaceWith(pic);

  // Title and source sit outside the picture, as in the Imagem block, so the zoomed image
  // never covers them.
  img.classList.add('gallery-image');

  if (titleText) {
    const imgHeader = document.createElement('div');
    imgHeader.classList.add('img-header');
    imgHeader.textContent = titleText;
    img.prepend(imgHeader);
  }

  if (descHtml) {
    const imgFooter = document.createElement('div');
    imgFooter.classList.add('img-footer');
    imgFooter.innerHTML = descHtml;
    img.append(imgFooter);
  }

  return imageElement.outerHTML;
}

// Same hover effect as the Imagem block: the image grows 50% around the cursor.
function enableZoom(block) {
  block.querySelectorAll('.gallery-image picture').forEach((picture) => {
    const image = picture.querySelector('img');
    if (!image) return;
    picture.classList.add('zoom-in');

    picture.addEventListener('mousemove', (e) => {
      const rect = picture.getBoundingClientRect();
      const moveX = ((e.clientX - rect.left) / picture.offsetWidth) * 100;
      const moveY = ((e.clientY - rect.top) / picture.offsetHeight) * 100;
      image.style.transformOrigin = `${moveX}% ${moveY}%`;
    });
    picture.addEventListener('mouseenter', () => {
      image.style.transform = 'scale(1.5)';
    });
    picture.addEventListener('mouseleave', () => {
      image.style.transform = 'scale(1)';
    });
  });
}

function handleText(textElement) {
  const elementToInjectHTML = textElement?.querySelector('div:last-child');
  elementToInjectHTML.innerHTML = decodeBase64(textElement?.textContent);
  return textElement?.outerHTML;
}

export default function decorate(block) {
  const urlParams = new URLSearchParams(window.location.search);
  const isPdfParam = urlParams.get('mode') === 'pdf';
  if (isPdfParam) {
    document.body.classList.add('pdf-mode');
  }
  const isPdf = document.body.classList.contains('pdf-mode') || isPdfParam;

  const variant = block?.children[0];
  const id = block?.children[1];
  if (id && id?.querySelectorAll('div')?.length < 3) {
    id.remove();
    block.setAttribute('id', id?.textContent?.trim());
  }

  const variantText = variant?.textContent?.trim();
  variant.remove();

  const texts = [];
  const images = [];

  block.classList.add(variantText);

  Array.from(block?.children).forEach((element) => {
    const type = element?.children[0];
    const typeText = type?.textContent?.trim();
    type.remove();

    if (typeText === 'txt') texts.push(element);
    if (typeText === 'img') images.push(element);
  });

  if (variantText === 'text-and-image-1-1' && texts.length !== images.length) {
    if (!isInEditor) return;
    const msgElement = document.createElement('div');
    msgElement.classList.add('error-notice');
    msgElement.innerHTML += `<div class="oaerror error"><strong>Atenção</strong> - Nesta variação da galeria a quantidade de imagens e textos deve ser a mesma.</div>`;
    block.insertBefore(msgElement, block.firstChild);
    return;
  }

  Array.from(block?.children).forEach((element) => {
    element.remove();
  });

  const containerClass = isPdf ? 'pdf-gallery-container' : 'splide';
  const trackClass = isPdf ? 'pdf-gallery-track' : 'splide__track';
  const listClass = isPdf ? 'pdf-gallery-list' : 'splide__list';
  const slideClass = isPdf ? 'pdf-gallery-item' : 'splide__slide';
  
  const arrowsHTML = isPdf ? '' : `
          <div class="splide__arrows">
            <button class="splide__arrow splide__arrow--prev">
              <i class="fa-solid fa-circle-chevron-left"></i>
            </button>
            <button class="splide__arrow splide__arrow--next">
              <i class="fa-solid fa-circle-chevron-right"></i>
            </button>
          </div>
  `;

  const wrapSplide = (content) => `
    <div class="${containerClass}" role="group">
      ${arrowsHTML}
      <div class="${trackClass}">
        <ul class="${listClass}">
          ${content}
        </ul>
      </div>
    </div>
  `;

  switch (variantText) {
    case 'image-only':
      block.innerHTML += wrapSplide(
        images?.map((img) => `<li class="${slideClass}">
            <div class="splide__slide__container">
                ${handleImage(img)}
            </div>
        </li>`)?.join('')
      );
      break;

    case 'text-only':
      block.innerHTML += wrapSplide(
        texts?.map((text) => `<li class="${slideClass}">
            <div class="splide__slide__container">
                ${handleText(text)}
            </div>
        </li>`)?.join('')
      );
      break;

    case 'text-and-image-1-1':
      block.innerHTML += wrapSplide(
        texts?.map((text, index) => `<li class="${slideClass}">
            <div class="splide__slide__container text-and-image-1-1">
                ${handleText(text)}
                ${handleImage(images[index])}
            </div>
        </li>`)?.join('')
      );
      break;

    case 'one-image-many-texts':
      block.innerHTML += wrapSplide(
        texts?.map((text) => `<li class="${slideClass}">
            <div class="splide__slide__container">
                ${handleText(text)}
            </div>
        </li>`)?.join('')
      );
      block.innerHTML += `
        <div class="image__container">
            ${handleImage(images[0])}
        </div>
      `;
      break;

    case 'one-text-many-images':
      block.innerHTML += `
        <div class="text__container">
            ${handleText(texts[0])}
        </div>
      `;
      block.innerHTML += wrapSplide(
        images?.map((img) => `<li class="${slideClass}">
            <div class="splide__slide__container">
                ${handleImage(img)}
            </div>
        </li>`)?.join('')
      );
      break;

    default:
      break;
  }

  if (!isPdf) {
    const elms = block.getElementsByClassName('splide');
    for (let i = 0; i < elms.length; i++) {
      new Splide(elms[i], {
        rewind: true,
        rewindSpeed: 1000,
        pagination: true,
      }).mount();
    }
  }

  if (!isPdf && block.classList.contains('image-zoom')) {
    enableZoom(block);
  }
}