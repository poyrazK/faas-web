/**
 * Keeps React working on a page the browser translates.
 *
 * Google Translate (Chrome's built-in one and the widget) swaps each text node
 * for a `<font>` holding the translation. React still holds the original text
 * node, so the next time it removes that node, or inserts before it, the DOM
 * throws `NotFoundError` and the whole route falls to the error screen. A busy
 * `Button` was enough: Connect GitHub crashed the page on every click.
 * https://github.com/facebook/react/issues/11538
 *
 * This remembers which `<font>` stands in for which text node and points
 * React's calls at it. Until a translation is seen, nothing changes: a wrong
 * removeChild still throws.
 */

let installed = false;

const isFont = (node: Node | null): node is HTMLElement => node?.nodeName === 'FONT';

export function installTranslationGuard() {
  if (installed || typeof MutationObserver === 'undefined') return;
  installed = true;

  const standIns = new WeakMap<Node, HTMLElement>();
  let translated = false;

  const observer = new MutationObserver(read);
  observer.observe(document, { childList: true, subtree: true });

  function read(records: MutationRecord[]) {
    for (const record of records) {
      if (record.type === 'characterData') {
        // React updated the text it still holds. Put it back in place of the
        // old translation; the translator then translates the new words.
        const font = standIns.get(record.target);
        if (font?.isConnected && !record.target.isConnected)
          font.replaceWith(record.target as Text);
        continue;
      }
      if (!translated) {
        if (![...record.addedNodes].some(isFont)) continue;
        translated = true;
      }
      for (const node of record.removedNodes) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        const font = [...record.addedNodes, record.previousSibling, record.nextSibling].find(
          isFont
        );
        if (!font) continue;
        standIns.set(node, font);
        observer.observe(node, { characterData: true });
      }
    }
  }

  /** The child of `parent` that is, holds, or stands in for `node`. */
  function childFor(parent: Node, node: Node): Node | null {
    read(observer.takeRecords());
    let current: Node | null = node.isConnected ? node : (standIns.get(node) ?? null);
    while (current && current.parentNode !== parent) current = current.parentNode;
    return current;
  }

  const { removeChild, insertBefore } = Node.prototype;

  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child?.parentNode === this || !(child instanceof Node)) {
      return removeChild.call(this, child) as T;
    }
    const actual = childFor(this, child);
    if (!translated) return removeChild.call(this, child) as T;
    // Remove only a translator's wrapper: any other ancestor holds more than `child`.
    if (isFont(actual)) removeChild.call(this, actual);
    else child.parentNode?.removeChild(child);
    return child;
  };

  Node.prototype.insertBefore = function <T extends Node>(
    this: Node,
    node: T,
    before: Node | null
  ): T {
    if (!before || before.parentNode === this) return insertBefore.call(this, node, before) as T;
    const actual = childFor(this, before);
    if (!translated) return insertBefore.call(this, node, before) as T;
    return insertBefore.call(this, node, actual) as T;
  };
}
