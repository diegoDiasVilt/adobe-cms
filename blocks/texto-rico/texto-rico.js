import { decodeBase64 } from "../../scripts/scripts.js";

function wrapTables(block) {
  block.querySelectorAll("table").forEach((table) => {
    const wrapper = document.createElement("div");
    wrapper.className = "rich-text-table-wrapper";
    table.replaceWith(wrapper);
    wrapper.append(table);
  });
}

function normalizeNonBreakingSpaces(html) {
  const template = document.createElement("template");
  template.innerHTML = html;

  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
  let textNode = walker.nextNode();

  while (textNode) {
    const tableCell = textNode.parentElement?.closest("td, th");
    const leadingWhitespace = tableCell ? textNode.nodeValue.match(/^[\u00a0 ]*/)[0] : "";
    const normalizedContent = textNode.nodeValue
      .slice(leadingWhitespace.length)
      .replace(/\u00a0/g, " ");

    textNode.nodeValue = leadingWhitespace + normalizedContent;

    textNode = walker.nextNode();
  }

  return template.innerHTML;
}

export default function decorate(block) {
  block.classList.add("rich-text");
  block.parentElement.classList.add("rich-text-wrapper");

  const firstChild = block.children[0];
  const id = block.children[1];

  if (id) {
    block.setAttribute("id", id?.textContent?.trim());
  }

  if (firstChild) {
    const paragraph = firstChild.querySelector("p");
    if (paragraph && paragraph.textContent) {
      const decodedHtml = decodeBase64(paragraph.textContent.trim());
      block.innerHTML = normalizeNonBreakingSpaces(decodedHtml);
    } else {
      block.innerHTML = "";
      firstChild.remove();
    }
  } else {
    block.innerHTML = "";
  }

  wrapTables(block);
}
