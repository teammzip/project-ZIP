const markerLine = /^[ \t]*\[(사진 [0-9]+|\/?(가운데|오른쪽|작게|크게|제목|굵게|빨강|파랑|초록|회색|인용)( · (가운데|오른쪽|작게|크게|제목|굵게|빨강|파랑|초록|회색|인용))*)\][ \t]*\r?$/gm;
const plainBody = body => body.replace(markerLine, '');

function literalIndex(text) {
    const literals = text.match(/[A-Za-z0-9_+%#?!*./\x5C-]+/g) ?? [];
    const codes = literals.map(token => token.replace(/[.]+$/, '').toLowerCase())
        .filter(token => /[_+%#?!*./\x5C-]/.test(token));
    const syllables = (text.match(/[가-힣]+/g) ?? []).filter(word => word.length === 1);
    return [...new Set([...codes, ...syllables])];
}

function indexDocument({ id, regionId, category, title, body, createdAt }, refinement) {
    const text = plainBody(body);
    return { post_id: id, region_id: regionId, category, title, body: text, created_at: createdAt,
        ...(refinement ? { title_literal: literalIndex(title), body_literal: literalIndex(text) } : {}) };
}

module.exports = { plainBody, indexDocument };
