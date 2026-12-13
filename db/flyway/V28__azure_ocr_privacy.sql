-- 수기 신고서 문자 인식 업체를 OCR.space에서 Azure로 바꾼 내용을 개인정보 처리방침에 반영한다.
-- 약관 버전 · 회원 동의 기록은 그대로 둔다. 이미 바뀌었으면 아무것도 바뀌지 않는다.
UPDATE terms_documents
SET content = REPLACE(REPLACE(REPLACE(content,
    '· 수기 신고서 문자 인식(국외 이전): a9t9 software GmbH(독일) · OCR.space. 유럽(프랑스·독일·핀란드) 서버에서 처리합니다. 문의는 team@ocr.space로 보낼 수 있습니다.',
    '· 수기 신고서 문자 인식: Microsoft Corporation · Azure AI Document Intelligence. 한국 중부 리전(Korea Central, 대한민국)에서 처리합니다.'),
    '- 이전 항목·시점·방법: 이용자가 글자 읽기를 요청할 때 선택한 신고서 사진을 암호화된 통신(HTTPS)으로 전송합니다.',
    '- 전달 항목·시점·방법: 이용자가 글자 읽기를 요청할 때 선택한 신고서 사진을 암호화된 통신(HTTPS)으로 전송합니다.'),
    '- 보유 기간: OCR.space는 인식 후 사진과 인식 결과를 삭제하며, API 요청의 IP 주소 로그는 한 달간 보관합니다. ZIP은 이용자가 저장한 내용을 메모에 보관합니다.',
    '- 보유 기간: Azure는 사진과 인식 결과를 분석이 끝난 뒤 24시간 동안 보관하고 자동으로 삭제합니다. ZIP은 이용자가 저장한 내용을 메모에 보관합니다.')
WHERE doc_type = 'PRIVACY' AND version = '2026-10-18'
  AND LOCATE('OCR.space', content) > 0;
