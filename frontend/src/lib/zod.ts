import { z } from 'zod'

/* 화면 코드는 'zod' 대신 여기서 z 를 가져와요.
 * zod 는 빠른 검사 방식을 쓸 수 있는지 new Function('') 으로 시험하는데, CSP 가 이를 eval 위반으로 기록해요.
 * jitless 를 켜면 시험을 건너뛰어요. 검사 규칙과 결과는 같아요.
 * 이 파일은 package.json 의 sideEffects 목록에 있어야 해요. 빠지면 빌드 때 아래 설정이 지워져요. */
z.config({ jitless: true })

export { z }
