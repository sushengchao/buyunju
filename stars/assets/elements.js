export function make(tag, style, text) {
    const node = document.createElement(tag);
    if (style) node.className = style;
    if (text != null) node.textContent = text;
    return node;
}

export function button(text, style, run) {
    const node = make('button', style, text);
    node.type = 'button';
    node.onclick = run;
    return node;
}
