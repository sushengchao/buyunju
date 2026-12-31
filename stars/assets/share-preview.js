export function setupPreview($) {
    const dialog = $('share-preview'), input = $('share-text'), status = $('share-status');
    const dialogs = document.querySelectorAll('.plan-dialog');
    for (const box of dialogs) {
        box.querySelector('.close-button').onclick = () => box.close();
        box.addEventListener('click', event => { if (event.target === box) box.close(); });
    }
    dialog.onclose = () => { input.value = status.textContent = ''; };
    function preview(title, text, scope) {
        $('share-title').textContent = title + ' · 分享预览';
        $('share-scope').textContent = scope;
        input.value = text;
        $('share-send').hidden = !navigator.share;
        dialog.showModal();
    }
    input.oninput = () => { status.textContent = ''; };
    async function share(copy) {
        const text = input.value.trim();
        if (!text) {
            status.textContent = '请先填写分享内容。';
            return;
        }
        try {
            if (!copy) return await navigator.share({ text });
            await navigator.clipboard.writeText(text);
            status.textContent = '已复制。';
        } catch (error) {
            if (error.name === 'AbortError') return;
            input.select();
            status.textContent = '已选中，请手动复制。';
        }
    }
    $('share-copy').onclick = () => share(true);
    $('share-send').onclick = () => share(false);
    return { preview, closePlans() {
        for (const box of dialogs) if (box.open) box.close();
    } };
}
