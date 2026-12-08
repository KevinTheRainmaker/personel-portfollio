# 채팅 프롬프트 캐시·응답 지연 검증

검증일: 2026-12-08 (Asia/Seoul)

## 변경과 측정 방법

- 기준선: `06f3bad` — 기존 프롬프트와 요청에 숫자 중심 계측만 추가.
- 최적화: `6717655` — 고정 지침·공개 웹사이트 근거를 첫 system 메시지에 두고, 한국 날짜를 다음 system 메시지로 분리. 이후 최근 대화와 현재 질문을 배치.
- 브라우저 대화별 무작위 UUIDv4를 sessionStorage에 보관하고 OpenRouter `session_id`로 전달. 새 대화와 공개 컨텍스트 revision 변경 시 회전하며, 라우팅 선호 용도로만 사용. ID로 서버 대화·권한을 조회하지 않음.
- 같은 질문을 전후 각 3회, 인사/연구 질문 번갈아 순차 실행. 총 6회씩. 최적화 표본은 하나의 신규 익명 라우팅 세션을 공유한다. baseline은 session_id가 없었다.
- 질문: `안녕!`, `고강빈의 MagToTheFuture 연구를 한 문장으로 설명해줘.`. 측정 요청에는 이전 대화를 넣지 않아 입력을 통제했다. 실제 UI 후속 대화는 별도 회귀 검증.
- 양쪽 모델 `~moonshotai/kimi-pro-latest`, max_tokens 1200, stream true 유지. 추론 강도·공급자 강제 지정·답변 캐시를 추가하지 않음.
- 실제 모델/공급자, usage의 cached_tokens, reasoning_tokens, 첫 답변 delta·done 시각 기록. 누락 필드는 null로 남김. 원문 답변 대신 길이와 SHA256만 저장.
- 클라이언트 첫 텍스트 시간은 HTTP 요청 시작부터 첫 비어 있지 않은 답변 delta까지이며 Jev·네트워크를 포함한다. start/HTTP 헤더 도착을 첫 답변으로 계산하지 않는다. 서버 first_content_ms는 Jev 이후 생성 스트림 시작부터 측정한다.
- 공급자 캐시를 강제 삭제하지 않았으므로 첫 표본을 cold cache로 단정하지 않는다. 순서와 라우팅을 함께 변경한 소표본 관측 비교이며, 속도 차이를 단일 변경의 인과효과로 단정하지 않는다.

## 로컬 검증

- Chat94 자동 테스트 PASS: 기존 Jev 차단·공개 근거·링크·스트림 처리, static/date 분리, JSON/stream 라우팅 전달, 임의 ID 무시, 세션 저장 장애·회전 포함.
- production build/typecheck PASS.
- 1440px/390px 브라우저: 점진 출력·초안 미저장·취소·오류·재로딩 세션 재사용·reset 교체·서버 revision 교체 PASS.
- 기존 컨텍스트 브라우저: legacy/stale 저장 삭제, reload 이력 유지, 열린 탭 revision 전환 PASS.
- 독립 보안 검토: 신규 중대 문제 없음. 기존 SEO/사용자 편집 유지.

## 공식 근거와 운영상 한계

[OpenRouter prompt caching](https://openrouter.ai/docs/guides/best-practices/prompt-caching)의 Moonshot 자동 캐시, session_id 공급자 선호, usage 캐시 계측 계약을 사용했다. 같은 공급자로 보내는 것은 최선 노력이며 장애 시 다른 공급자로 바뀔 수 있다.

이는 공개 컨텍스트 전송을 생략하는 기능이 아니다. 완전한 공개 근거를 매 요청 제공하면서 공급자의 반복 prefix 계산 재사용을 돕는다. 캐시 적중은 추론·출력 생성 시간을 제거하지 않는다. 컨텍스트 변경은 새 근거를 보내므로 과거 공개 정보가 현재 사실을 대체하지 않는다.

## 운영 전후 결과

1차 최적화 `6717655` Vercel success, 실제6/6 성공. 첫 텍스트 중앙값 5,617.5→10,137.5ms로 악화했다. 6회 모두 Relace이며 뒤4회는 5,504토큰 캐시 적중이었으나 속도 개선으로 이어지지 않았다. 이 불리한 결과도 원시 계측에 보존한다.

따라서 `2f22eca`에서 공식 `provider.sort: latency`를 JSON·stream 모두 적용했다. 특정 공급자 고정·모델 변경·추론 파라미터 변경·개인정보 설정 완화는 하지 않았다. 요청의 낮은 지연을 우선하며 공급자 선택과 비용은 기존 기본 라우팅과 달라질 수 있다. [공식 공급자 선택 계약](https://openrouter.ai/docs/guides/routing/provider-selection)을 확인했다. 최종 배포 Vercel success 및 실제6/6 성공.


| 전체 표본 중앙값·합산 비율 | 기준선 06f3bad | 순서+세션 6717655 | 최종 저지연 라우팅 2f22eca |
| --- | ---: | ---: | ---: |
| 첫 답변 텍스트 | 5,617.5ms | 10,137.5ms | 4,146ms |
| 답변 완료(done) | 6,267.5ms | 11,403ms | 4,530ms |
| cached_tokens / prompt_tokens 합계 | 0.58% | 66.33% | 66.52% |
| 실제 요청 성공 | 6/6 | 6/6 | 6/6 |
| 관측 공급자 | InferenceNet, Modal, Relace, Nebius | Relace | Modal |

모든 표본의 실제 모델은 `moonshotai/kimi-k3.1-pro`, 공개 컨텍스트 revision도 동일했다. 최종 전체 표본 기준 첫 텍스트 중앙값 26.2%, 완료 중앙값 27.7% 감소가 관측됐다. 인사 첫 텍스트 중앙값 4,987→3,415ms, 연구 질문 6,146→4,806ms. 연구 질문 최종3회는 모두 5,504/5,558 입력토큰(99.03%) 캐시 적중이었다.

**첫 요청 지연이 해결됐다는 뜻은 아니다.** 최종 첫 두 요청은 8,158ms와 9,414ms였다. 전체 첫 텍스트 범위는 기준선 2,547~8,219ms, 최종 2,466~9,414ms로 최댓값은 악화했다. 세 번째~여섯 번째 최종 요청은 2,466~4,806ms였다. 요청당 추론 토큰은 최종235~608개가 남았다. 생성 부하·추론 분량·공급자·시점이 달라지므로 캐시 자체의 순수 지연 효과나 항상 빨라진다는 보장은 하지 않는다. 결과는 장기 p95/SLA가 아닌 각설정6회 관측이다.

재현 가능한 원시 계측(답변 원문·인증 토큰·키 제외):

- [기준선](measurements/chat-cache-baseline.json)
- [순서+세션 적용, 악화 표본 포함](measurements/chat-cache-optimized.json)
- [최종 저지연 라우팅](measurements/chat-cache-optimized-latency.json)

`frontend/scripts/benchmark-chat-cache.js`는 label별 JSON을 생성하며, 재실행 시 기존 파일을 덮으므로 역사적 표본은 먼저 보존해야 한다. label은 배포 설정을 변경하지 않는다. 측정 전 대상 배포와 실제 설정을 확인해야 한다.

최종 Chat94/build PASS, 고정 저지연 라우팅 추가에 대한 독립 보안 검토 신규문제없음. 배포된 사이트에서도 1440/390px 스트리밍·세션 검증 PASS(브라우저 전송은 모의 응답 사용, 실제 모델은 위18회 측정으로 별도 검증).

추가 실제 기능 smoke: 세 문장 설명 요청에서 첫 텍스트13,360ms,done15,120ms,47delta로점진출력PASS. benchmark의한문장질문과다르므로6회비교표에합산하지않았다. 이결과도초기출력지연이아직남는근거다. 이어진무관레시피질문은생성없이고정JSON거절PASS.
