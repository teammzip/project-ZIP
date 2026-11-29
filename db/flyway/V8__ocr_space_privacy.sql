-- 수기 신고서 문자 인식 제공자 변경을 개인정보 처리방침에 반영한다.
UPDATE terms_documents
SET content = REPLACE(REPLACE(REPLACE(content,
    '· 수기 신고서 문자 인식(국외 이전): Google LLC · Google Cloud Document AI. 서버에 설정한 Google Cloud 처리 리전에서 인식합니다.',
    '· 수기 신고서 문자 인식(국외 이전): a9t9 software GmbH(독일) · OCR.space. 유럽(프랑스·독일·핀란드) 서버에서 처리합니다. 문의는 team@ocr.space로 보낼 수 있습니다.'),
    '- 보유 기간: Google Cloud는 실시간 처리 요청의 문서 데이터를 메모리에서 처리합니다. ZIP은 이용자가 저장한 초안을 메모에 보관합니다.',
    '- 보유 기간: OCR.space는 인식 후 사진과 인식 결과를 삭제하며, API 요청의 IP 주소 로그는 한 달간 보관합니다. ZIP은 이용자가 저장한 내용을 메모에 보관합니다.'),
    '· 국외 이전을 원하지 않으면 해당 기능을 쓰지 않을 수 있습니다. AI를 쓰지 않으면 AI 답변과 사진으로 고지서 읽기를, 지도·날씨를 쓰지 않으면 해당 화면만 쓸 수 없고 다른 기능은 그대로 쓸 수 있습니다. 이메일 발송은 가입과 본인 확인에 필요해서, 거부하면 가입할 수 없습니다.',
    '· 국외 이전을 원하지 않으면 해당 기능을 쓰지 않을 수 있습니다. 선택 기능은 AI 답변, 사진으로 고지서·수기 신고서 읽기, 지도·날씨입니다. 이메일 발송은 가입과 본인 확인에 필요해서, 거부하면 가입할 수 없습니다.')
WHERE doc_type = 'PRIVACY' AND version = '2026-10-18'
  AND LOCATE('수기 신고서 문자 인식(국외 이전): Google LLC', content) > 0;
