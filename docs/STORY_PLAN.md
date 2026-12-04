# Thin Ice: kế hoạch kể chuyện cho người không biết gì về crypto

Bài nộp: Consumer Apps, Long Tail hackathon (CoinGecko × Solana). Hạn chót 15/12/2026.

**Nguồn của kế hoạch này:**
- Báo cáo của 5 người đọc: người chưa từng dùng crypto (1440px), sinh viên chơi memecoin (390px), nhà báo (1440px), người bận rộn dùng điện thoại (390px), giám khảo hạng mục Consumer (1440px).
- Bản chụp trang live trong `docs/audit/`.
- Code trong `src/`.

Mọi con số ví dụ bên dưới đều chép từ bản chụp **ngày 4/12/2026, khoảng 04:41 UTC**. Đó là số live, lần tải sau sẽ khác. Chữ tiếng Anh trong ngoặc kép là chữ đang có hoặc chữ đề xuất cho site. Site vẫn giữ tiếng Anh.

**Vấn đề cốt lõi:** ý tưởng của Thin Ice ai cũng hiểu ngay. Cả 5 người đều khen câu "What would your wallet really sell for?" và ba ô "On screen / If you sold everything now / Lost to thin ice". Họ không bỏ đi vì ý tưởng khó. Họ mất lòng tin ở **một vài con số và nhãn mâu thuẫn nhau**:
- SOL và một đồng đô la số bị gắn nhãn "almost nobody to sell to".
- Bán nhiều lại được ít tiền hơn bán ít.
- "6 of 11 on thin ice" nhưng không có chip "Thin ice" nào.
- "keeps 100%" trong khi chỉ nhận $9,957 cho $10,000.

Vì vậy P0 phải **sửa sự thật và cách nói trên các con số** trước, rồi mới đến glossary hay trang mới.

---

## 0. Người đọc đã hiểu gì, chưa hiểu gì

### Đã hiểu (cả 5 người)
- Câu chuyện chính: màn hình ví hiện một con số, nhưng bán thật thì nhận ít hơn. Cả 5 câu tóm tắt một dòng đều đúng ý này.
- Ba ô tổng ở đầu báo cáo ví, nhờ mỗi ô có một dòng giải thích ngắn.
- Bảng chú giải "How thick is the ice?": năm trạng thái, mỗi trạng thái có một câu thường và một khoảng %. Đây là chỗ hai người "vỡ ra" ý tưởng. Tiếc là nó nằm cách đầu trang khoảng 2.500px.
- Thang độ sâu (depth ladder) của Bonk, từ "Sell $100" đến "Sell $1M". Cả 5 người gọi đây là phần dễ hiểu nhất.
- Các câu trấn an: "read-only, nothing to sign", "Not financial advice", "No trackers · No cookies". Cũng như sự thẳng thắn của trang /limits và câu cảnh báo dưới "If the biggest wallet sold".

### Chưa hiểu hoặc hiểu sai
Bảng đếm: số người gặp cùng một vấn đề (tính cả lostPoints, misreadNumbers, trustGaps và unknownTerms).

| Vấn đề | Số người | Ai gặp |
|---|---|---|
| "6 of 11 positions are on thin ice" nhưng chip chỉ có "Open water 6 · Firm 2 · Solid 3". "Thin ice" vừa là tên một trạng thái, vừa là từ chung cho "xấu". | **5/5** | tất cả |
| "Lost to thin ice $396,718,961" (màu đỏ) bị đọc thành tiền đã mất, bị hack hoặc sập. | **5/5** | tất cả |
| SOL (9,300,003 SOL), USD1, ETH bị gắn "Open water · There is almost nobody to sell to right now." Người đọc hiểu là bản thân đồng coin không bán được. | **5/5** | 2 người coi là blocker (điện thoại, giám khảo); nhà báo cũng coi là blocker |
| Thẻ "JUP" / "CG" cạnh số tiền: "$25,462 JUP" bị đọc thành 25.462 đồng JUP. | **5/5** | tất cả |
| "Your position equals 12227% of all its liquidity" không đọc được. | **5/5** | tất cả |
| "PQC" xuất hiện hai lần với hai kết quả khác nhau (47.1% và 81.5%), trông như lỗi. | **5/5** | tất cả |
| Làm tròn: Bonk "Sell $10k … keeps 100% → $9,957" nhưng dòng dưới ghi "$10k → 99.6%". "100.0% of the screen value" trong khi vẫn còn $25,766. | **5/5** | tất cả |
| Trang /check viết cho lập trình viên (Blink, Actions spec, GET/POST, dial.to). | **5/5** | tất cả |
| /limits ghi "stablecoins are held at $1", nhưng USD1 "moves 0.03× SOL" và giảm từ $500,150,981 xuống $495,238,942. | **5/5** | tất cả |
| Lời mời "Is this your wallet? Connect it to move thin positions into USDC" nghe như lừa đảo, hoặc không có nút bấm. | **5/5** | tất cả |
| Tên token toàn ký hiệu "▶︎ •၊၊||၊|။|•" trông như trang bị vỡ. | **5/5** | tất cả |
| "GT Score" và "GeckoTerminal trust score" không ai giải thích; 62/100 tốt hay xấu? | **5/5** | tất cả |
| "Holders 1,021,316, −0.6% in 29 days": 29 hay 30 ngày? giá hay số người? | **5/5** | tất cả (misread) |
| "No clean exit: even a small sale loses 5%+ · keeps 95%+" tự mâu thuẫn trong cùng một dòng. | 4/5 | trừ người dùng điện thoại |
| AISM "$3.91 on screen" mà bán được "$4.17", vẫn ghi "you keep 100%". | 4/5 | trừ người dùng điện thoại |
| Ví mẫu đều là ví khổng lồ ($396M, $1.7B), người đọc không hình dung được kết quả cho số tiền nhỏ của mình. | 4/5 | trừ nhà báo |
| Thẻ ở /check dùng mức bán $100k (BB84 15.7%), trang chủ dùng $10k (BB84 63.5%). Người đọc tưởng site tự mâu thuẫn. | 4/5 | trừ giám khảo (giám khảo thấy PQC trùng ở đây) |
| "Wallet · Wallet 3" trong danh sách holder Bonk thật ra là ví "Binance 3". | 4/5 | trừ nhà báo |
| "1 crack or sink" và chữ "floe" khó hiểu. | 4/5 | trừ nhà báo |
| "The ice under Bonk holds about $56k at once" bị hiểu là tổng giá trị Bonk. | 4/5 | trừ giám khảo |
| **Bán nhiều được ít hơn bán ít**: JUP "Only the first $344k sells cleanly" nhưng bán hết được $25,462; USD1 $403k so với $294,892; BNSOL $1.8M so với $99,579; Bonk $1M → $106,447 so với $18M → $95k. | 3/5 | người chưa dùng crypto, nhà báo (blocker), giám khảo |
| Không biết tìm **địa chỉ ví** ở đâu, có an toàn để đưa không. | 3/5 | **blocker với cả 3 người không rành** (chưa dùng crypto, sinh viên, điện thoại) |
| Đoạn đầu trang chủ ("Jupiter quote… USDC… balance × last price") đã mất người đọc ngay câu thứ hai. | 3/5 | sinh viên, điện thoại, người chưa dùng crypto |
| Không biết ai làm site, không có liên hệ. | 3/5 | người chưa dùng crypto, nhà báo, điện thoại |
| Nút "Get a Solana wallet ↗" giống phễu bán hàng. | 3/5 | người chưa dùng crypto, sinh viên, nhà báo |
| "headroom search (quotes at 0 more sizes…)" trông như lỗi. | 3/5 | người chưa dùng crypto, điện thoại, giám khảo |
| "Dialect… offline since November 2026" khiến tính năng trông như hỏng. | 3/5 | sinh viên, điện thoại, giám khảo |
| Site không nói rõ là sàn tập trung (Binance, Coinbase) **không được tính**. | 2/5 | nhà báo, giám khảo |
| /limits ghi "4 largest positions" nhưng trên báo cáo, headroom lại hiện ở AISM. | 2/5 | người chưa dùng crypto, giám khảo |
| "Mint authority Revoked": tốt hay xấu? | 2/5 nêu rõ, 4/5 không biết từ này | |
| "ETH … 880,149.1 … $15,273,166", tức khoảng $17 một ETH. | 1/5 | giám khảo |
| Trang chủ có giờ nhưng không có ngày, nên khó trích dẫn. | 1/5 | nhà báo |
| "Winter is coming…" nghe như dự báo sập giá. | 1/5 | người chưa dùng crypto |

**Đọc bảng này thế nào:** các vấn đề 5/5 phần lớn là **chữ và nhãn**, sửa nhanh. Ba vấn đề làm người đọc bỏ đi là:
1. Không tìm được địa chỉ ví (với người mới).
2. SOL và USD1 bị gắn "nobody to sell to" (với người đọc kỹ).
3. Bán nhiều được ít hơn (với nhà báo và giám khảo).

---

## 1. Câu chuyện một câu và thứ tự đọc trang chủ

### Câu chuyện một câu (bản tiếng Anh dùng trên site)
> "Your wallet shows what your coins are worth at today's price. Thin Ice asks the market what someone would actually pay you if you sold them all right now, and shows you how thick the ice is under each one."

Bản kỹ thuật vẫn giữ, đặt ngay dưới cho chuyên gia: "Balance × CoinGecko market price, next to a live Jupiter quote to sell into USDC."

### Thứ tự các khối trên trang chủ (từ trên xuống)
1. **Eyebrow:** "Winter is coming…". Giữ chữ "winter" nếu đó là chủ đề của bài nộp, nhưng làm dịu đi (xem mục 4, P2).
2. **H1 giữ nguyên:** "What would your wallet really sell for?". Đây là câu cả 5 người khen.
3. **"In plain words" (mới, P0):** hai câu không có thuật ngữ. Đoạn cũ ("balance × last price… Jupiter quote… USDC") lùi xuống thành dòng chữ nhỏ, có thuật ngữ gạch chấm (P1).
4. **Ô nhập + "Where do I find an address?" (mới, P0):** một dòng mở ra tại chỗ, giải thích địa chỉ là gì, tìm ở đâu, và đưa ra có an toàn không. Lời mời tải ví nằm trong đó, không đặt ở header.
5. **Chip coin + câu dẫn mới (P0):** "Or try a coin everyone knows: its ladder starts at a $100 sale." Câu này trả lời đúng nỗi lo "số của tôi nhỏ thì sao".
6. **Hình biển băng (giữ, cột phải trên desktop)**, kèm caption viết lại (mục 4).
7. **"How thick is the ice?" (bảng chú giải) chuyển lên đây (P0).** Hiện nó ở gần cuối trang. Đây là chỗ người đọc hiểu ý tưởng, nên phải đứng trước ví mẫu và lưới coin. Riêng câu của Open water phải sửa (mục 3, C4).
8. **Ví mẫu (giữ), thêm câu dẫn thật thà (P0):** "These are two giant organisation wallets, so their numbers are huge and mostly about size."
9. **"The ice right now, floe by floe" (lưới 8 coin, giữ)**, kèm câu tổng kết dễ đọc và cách phân biệt symbol trùng.
10. **Ba cột "Two prices / Reasons / Your keys"**, thêm một dòng về phí và người làm (P1).
11. **Link cuối trang:** "How it works" (trang mới, P1) và "What Thin Ice can and can't tell you" (/limits).

Trên điện thoại (390px) giữ thứ tự này. Hình biển băng đã nằm sau ô nhập nên không cần đổi.

---

## 2. Trang mới

| Trang | Ưu tiên | Vì sao đáng có | Nội dung |
|---|---|---|---|
| **/how-it-works** | P1 | Link "How it works" trên header **hiện trỏ tới /limits** (`src/app/layout.tsx`). /limits là trang "chữ nhỏ", không phải trang giải thích, nên người mới bấm "How it works" lại gặp OHLCV và slope. Ba người cần một chỗ đọc 60 giây. Trang này cũng dùng làm cảnh mở đầu video demo. | (1) **Số trên màn hình** = số lượng × giá CoinGecko. (2) **Hỏi thị trường:** Thin Ice hỏi Jupiter "bán hết cho tôi bằng USDC ngay bây giờ thì được bao nhiêu?". (3) **Độ dày của băng:** phần giữ lại = tiền bán được ÷ số trên màn hình, có 5 trạng thái (dùng lại `IceSlab` và `ICE_COPY`, không cần dữ liệu mới). (4) **Vì sao bán to thì mất nhiều:** chỉ sang thang độ sâu của BONK (link /t/…, không nhúng số cố định). (5) **Những gì Thin Ice không thấy:** sàn tập trung, bán dần theo thời gian, tương lai. (6) **An toàn:** địa chỉ là công khai, đọc báo cáo không ký gì, swap chỉ xảy ra khi bạn tự ký, Thin Ice không thu phí (cần chủ dự án xác nhận, xem mục 3, C15). (7) **Glossary** đầy đủ có anchor `#glossary`. Header đổi thành "How it works" → /how-it-works, còn "Limits" vẫn nằm trên ProofLine. |

**Không cần thêm trang nào khác.** /check không cần route mới, chỉ đổi thứ tự (mục 3, C12). Glossary nằm trên /how-it-works và mở tại chỗ trên mọi trang, không phải một trang riêng.

---

## 3. Component cần thêm hoặc sửa

Ký hiệu công sức: S ≤ 2 giờ, M 2–5 giờ, L > 5 giờ.

### Báo cáo ví (`/w/[address]`, `src/components/report-view.tsx`)

**C1. Tiêu đề khớp với chip (P0, S)**
- **Code:** `report-view.tsx`, biến `headline` và `atRisk` (= thin + cracking + open-water, tức `exit.ratio < 0.85` hoặc không có route).
- **Đổi thành:** "6 of 11 positions would lose more than 15% if each were sold all at once."
- **Chip:** gộp thành một nhóm có nhãn, ví dụ "Below firm ice: Open water 6". Như vậy con số 6 nhìn thấy được ngay dưới tiêu đề. Với Binance: "24 of 25" = Cracking 9 + Open water 13 + Thin ice 2.
- **Dữ liệu:** `report.counts`, `ICE_THRESHOLDS.firm` trong `src/lib/ice.ts`.
- `shareText` của `SharePanel` đổi theo cùng câu.

**C2. Ba ô tổng: giữ cấu trúc, đổi nhãn ô thứ ba (P0, S)**
- **Code:** component `Stat` trong `report-view.tsx`.
- **Ô 2:** dòng phụ đổi thành "one live Jupiter quote per coin, for the whole amount at once".
- **Ô 3:** nhãn "Lost to thin ice" → "Missing if sold all at once". Dòng phụ: "screen minus sale value · a what-if, nothing was sold".
- **Màu:** giữ cách tô theo `haircutPct`.
- **Phần trăm:** dùng hàm format mới (C6), để 99.99% không hiện thành "100.0%".
- **Dữ liệu:** `report.totals.marketUsd / exitUsd / haircutUsd / haircutPct`.

**C3. Hộp "In plain words" ngay dưới ba ô (P0, M)**
Hai đến ba câu sinh từ dữ liệu đã có, không thêm lần gọi API nào.
- **Ví dụ với ví Jupiter** (số chụp ngày 4/12, khoảng 04:41 UTC):
  > "If this wallet sold each coin all at once right now, live sell quotes add up to $25,766. Its screen says $396,744,727. Almost all of the gap is one coin, JUP: 1,700,000,000 tokens, far more than buyers on Solana's on-chain markets can take in one go. Selling only the first $344k of it would keep 95% or more. Nothing has been sold; this is a what-if."
- **Dữ liệu:**
  - `totals.exitUsd`, `totals.marketUsd`.
  - Coin có `dollarsAtRisk()` lớn nhất (`src/lib/ice.ts`): `symbol`, `amount`, `exit.outUsd`.
  - `headroom.okUsd` (`src/lib/headroom.ts`).
- **Quy tắc:** câu không có động từ khuyên ("should", "sell now"). Nếu ví "Solid ground" thì chỉ một câu: "Each coin here could be sold all at once for about what the screen says."

**C4. Câu mô tả trạng thái phải nói về *cỡ của lần bán*, không phải về đồng coin (P0, S)**
- **Code:** `ICE_COPY["open-water"].plain` trong `src/lib/ice.ts`. Câu này dùng chung cho bảng chú giải, các dòng báo cáo và lưới coin.
- **Hiện tại:** "There is almost nobody to sell to right now."
- **Đề xuất (chung):** "Selling all of it at once would find almost no buyers."
- **Theo từng dòng** trong `Floe` (`report-view.tsx`):
  - Nếu `exit.status === "no-route"`: "No buyer found on Solana's on-chain markets right now."
  - Nếu `exit.outUsd > 0` và có `headroom.okUsd`: thêm "Smaller sales are fine: the first $9.0M sells cleanly." (SOL của Binance, số chụp ngày 4/12).
- **Dữ liệu:** `exit.status`, `exit.outUsd`, `headroom.okUsd`.
- Đây là bản sửa lớn nhất cho chuyện "SOL không bán được".

**C5. Dòng headroom và ghi chú "bán ít được nhiều hơn" (P0, M)**
- **Code:** `HeadroomLine` trong `report-view.tsx`, kết hợp với `headroomSummary()` trong `src/lib/headroom.ts`.
- **Sửa 1:** bỏ hậu tố cố định " · keeps 95%+".
  - Trường hợp `none`: "Even a small sale loses more than 5%."
  - Trường hợp `partial`: "Up to $344k sells while keeping 95%+." (JUP, số chụp ngày 4/12).
- **Sửa 2: ghi chú mới.** Tính `bestPayout = max(p.sizeUsd × p.ratio)` trên `headroom.probes`. Mảng này đã chứa sẵn lần quote toàn bộ và lần quote 10%, cộng các size đã dò thêm. Nếu `bestPayout > exit.outUsd × 1.05` thì hiện:
  > "One sale of all of it pays less ($25,462) than selling only the first $344k would. Far beyond what the pools can take, a bigger quote can come back lower."
  - Số tiền "$344k × tỉ lệ thật" lấy từ probe, không ước lượng.
  - Câu này trả lời đúng điểm blocker của nhà báo, và không đổi định nghĩa của tổng "If you sold everything now".
- **Sửa 3:** dòng "Room to sell over $1.0M at once" dưới SOL $291.65 đổi thành "The market for SOL takes over $1.0M in one sale at 95%+". Như vậy người đọc thấy rõ đây là độ sâu của thị trường, không phải nói về khoản họ đang giữ.

**C6. Hàm format "keeps" dùng chung (P0, S)**
- **Code:** thêm `keepText(ratio)` vào `src/lib/format.ts`, thay ba bản đang tự viết:
  - `report-view.tsx`: `pct(Math.min(ratio, 1), ratio >= 0.995 ? 0 : 1)`
  - `token-view.tsx` `keepText`
  - `live-field.tsx` / `ice-field.tsx` `keepText`
- **Quy tắc:**
  - Chỉ ghi "100%" khi ratio ≥ 0.9995. Ngược lại luôn hiện 1 chữ số thập phân, ví dụ "99.6%". Như vậy Bonk $10k sẽ hiện 99.6%, khớp với "Sizes quoted".
  - Nếu ratio < 0.001 và `outUsd > 0`: "under 0.1%". Thay cho "0.0%" đang đứng cạnh $25,462.
  - Nếu ratio > 1.005: "keeps 100% (+6.6% above screen price)". Đây là AISM: $4.17 so với $3.91. Phần trăm tính từ `exit.ratio`, không đoán.
- **Kèm theo:** unit test trong `src/lib/*.test.ts` (đã có vitest, chạy bằng `npm test`).

**C7. Chú thích thẻ nguồn (P0 phần chú thích, S; P1 phần đổi chữ trên thẻ)**
- **Code:** `src/components/source-chip.tsx`.
- **P0:** thêm một dòng ngay dưới ba ô tổng (và trên trang token): "Tags show where a number came from: CG = CoinGecko, JUP = a live Jupiter quote. Click one to see the exact call."
- **P1:** đổi chữ hiện trên thẻ thành "CoinGecko" / "Jupiter" và thêm `aria-label` "Source: …". Lý do: khi token chính là JUP, "$25,462 JUP" bị đọc thành số lượng coin.
- **Dữ liệu:** `Source.provider`.

**C8. Cờ thanh khoản viết bằng lời thường (P0, S)**
- **Code:** `deriveFlags()` trong `src/lib/ice.ts`, cờ `position-vs-liquidity`.
- **Khi `share ≥ 2`:** "This holding is worth about 122× all the money in its trading pools" (12227% → 122×, số chụp ngày 4/12).
- **Khi `share < 2`:** "This holding is worth 63% of all the money in its trading pools" (KMNO).
- **Đổi chữ "Your position" thành "This holding"**, vì đa số người xem không phải chủ ví.
- **Dữ liệu:** `marketValueUsd / liquidityUsd` (CoinGecko `total_reserve_in_usd`).
- Các cờ khác đổi chữ ở mục 4.

**C9. OwnerBanner không mời "move into USDC" khi không có gì để bấm (P0, S)**
- **Code:** `src/components/owner-banner.tsx`. Khi `wallets.length === 0`, hiện chữ "Connect it" nhưng không có nút. Giám khảo gọi đây là "dead end".
- **Đề xuất:**
  - Nhánh không có ví: ẩn banner.
  - Nhánh có ví: "Is this your wallet? Connect {Phantom} to see swap options. Nothing is swapped unless you approve it in your wallet; reading this report never needs a signature."
  - Nhánh chủ ví: giữ, nhưng bỏ cách nói "step onto solid ground" khỏi câu dẫn.
- Tính năng swap (`step-to-solid.tsx`) vẫn giữ nguyên.

### Trang chủ (`src/app/page.tsx`, `src/components/*`)

**C10. Trợ giúp "Where do I find an address?" (P0, S)**
- **Code:** `src/components/address-form.tsx`. Thêm `<details>` ngay dưới label. Dùng lại ý đã có trong thông báo lỗi ("like the one in your wallet's Receive screen").
- **Nội dung:** mục 4.
- **Dữ liệu:** không cần.
- **Kèm theo:** link "Get a Solana wallet" chuyển vào đây ("Don't have one? You don't need one to use Thin Ice."). Nút trên header bỏ (xem C16).

**C11. Phân biệt symbol trùng (P0, S)**
- **Code:**
  - `src/components/live-field.tsx`
  - `src/components/ice-field.tsx` (`FloeFor`)
  - `src/app/api/actions/ice/icon/route.tsx` (thẻ Blink)
- **Cách làm:** khi hai slab có cùng `symbol`, thêm 4 ký tự đầu của mint, ví dụ "PQC · 7xKX", và `title` là mint đầy đủ.
- **Dữ liệu:** `FieldSlab.mint` (`src/lib/hero.ts`).
- **Lưu ý:** không gắn nhãn "impersonator", vì không có dữ liệu chứng minh.

### Các trang khác

**C12. /check: phần cho người thường trước, phần cho dev sau (P1, S)**
- **Code:** `src/app/check/page.tsx`, `src/components/blink-preview.tsx`.
- **Đầu trang:** H1 giữ, đoạn đầu đổi (mục 4).
- **Ba gạch đầu dòng kỹ thuật và câu Dialect** chuyển vào `<details>` "For developers: how the Action works".
- **Dưới thẻ:** thêm "This card uses a $100k sale, so its numbers are lower than the home page's $10k view."
- **Nút "Check my wallet":** thêm dòng phụ "Sends only your public address."
- **Dữ liệu:** `SALE = 100_000` trong `icon/route.tsx`, `FIELD_SALE_USD` trong `hero.ts`.

**C13. Trang token: "In plain words", ý nghĩa từng dòng Facts, so sánh whale (P1, M)**
- **Code:** `src/components/token-view.tsx`.
- **(a) Tiêu đề:** đổi câu sinh từ `tokenHeadline()` trong `src/lib/token-math.ts`. Ví dụ "The ice under Bonk holds about $56k at once." → "You could sell up to about $56k of Bonk in one go and keep 95% of the screen value."
- **(b) Hộp "In plain words"**, sinh từ `t.ladder` (ví dụ số chụp ngày 4/12):
  > "Sales of $100 to $10k get back about what the screen says (99.6% at $10k). A $100k sale keeps 76.1%. A $1M sale keeps 10.6%."
- **(c) Facts: thêm vế giải thích sau giá trị.** Không dùng chữ "good" hay "bad".
  - "Mint authority: Revoked · no one can create more Bonk"
  - "Freeze authority: Revoked · no one can freeze holders' Bonk"
  - "GT Score: 62 / 100 · GeckoTerminal's own score; Thin Ice flags anything under 30"
  - **Dữ liệu:** `t.info.mintAuthority`, `freezeAuthority`, `gtScore`.
- **(d) Whale:** khi `whale.outUsd` nhỏ hơn mức trả cao nhất trên ladder, thêm câu:
  > "That is less than the $1M sale above paid ($106,447): far beyond the market's depth, a bigger quote can come back lower."
  - **Dữ liệu:** `t.whale.outUsd`, `t.ladder[].outUsd`.

**C14. /limits: bổ sung những gì người đọc thấy thiếu (P0, S)**
- **Code:** `ITEMS` trong `src/app/limits/page.tsx`. Chữ cụ thể ở mục 4.
- **Phạm vi của Jupiter:** chỉ chợ on-chain của Solana, không có sàn tập trung.
- **Stablecoin:** nêu đúng 4 mint trong `STABLECOIN_MINTS` (USDC, USDT, PYUSD, USDS) thay cho "stablecoins". Lý do: USD1 không nằm trong danh sách này.
- **Headroom:** nói đúng luật trong code: "4 largest positions **that have a sell quote**, stablecoins skipped" (`addHeadroom()` trong `src/lib/report.ts` lọc theo `exit.status === "ok"`). Đây là lý do AISM có headroom còn Meow và UCF thì không.
- **Mục mới "Why a bigger sale can pay less":** xem mục 4.

**C15. Ai làm Thin Ice, có thu phí không (P1, S)**
- **Code:** thêm vào footer (`src/app/layout.tsx`) và trang /how-it-works.
- **Đã kiểm tra trong code:**
  - `src/lib/swap.ts` không có platform fee hay referral nào; chỉ có priority fee của mạng.
  - Link Phantom (`wallet.tsx`) không có mã giới thiệu.
- **Câu đề xuất:** "Thin Ice takes no fee on swaps and earns nothing from wallet links." **Chủ dự án xác nhận lại trước khi đăng.**
- **Tên người làm và liên hệ:** chủ dự án tự điền, **không bịa**.

**C16. Header (P1, S)**
- **Code:** `ConnectButton` trong `src/components/wallet.tsx`. Khi không có ví, nút này hiện "Get a Solana wallet ↗".
- **Đề xuất:** bỏ nút đó khỏi header (link đã chuyển vào C10). Header còn lại "How it works" + (nếu có ví) "Connect wallet".

**C17. Glossary: thuật ngữ gạch chấm, mở tại chỗ (P1, M)**
- **Code mới:**
  - `src/lib/glossary.ts`: một map `term → {plain, detail}`.
  - `src/components/term.tsx`: `<button>` có gạch chân chấm, mở popover ngay tại chỗ, đóng bằng Esc, dùng được bằng bàn phím. Trên mobile là `<details>`.
- **Dùng ở lần xuất hiện đầu tiên trên mỗi trang:**
  - Trang chủ: Jupiter, quote, USDC, CoinGecko, liquidity, floe.
  - Báo cáo ví: dust, headroom, liquidity.
  - Trang token: depth ladder, price impact, route, GT Score, Mint/Freeze authority, FDV.
  - /check: Blink, Solana Action.
- **Danh sách đầy đủ** đặt ở /how-it-works#glossary. Nội dung ở mục 5.

**C18. Tên token toàn ký hiệu (P2, S)**
- **Code:** `src/components/untrusted.tsx`.
- **Cách làm:** nếu chuỗi đã làm sạch không có chữ cái hay chữ số Latin, hiện thêm "(unreadable name) · {mint 4…4}".
- Vẫn render dạng text node như hiện nay, nên giữ nguyên tính an toàn.

**C19. Nhãn holder trùng với ví mẫu (P2, S)**
- **Code:** `HoldersTable` trong `token-view.tsx`.
- **Cách làm:** nếu `h.address` trùng một địa chỉ trong `DEMO_WALLETS` (`src/app/page.tsx`, nhãn Solscan đã kiểm tra ngày 2/12), hiện "Binance 3 (Solscan label) · see its report →" link tới /w/…
- **Lưu ý:** nhãn "Wallet 3" là nhãn **của CoinGecko** (`top_holders.label`), không phải bị cắt cụt.
- Cần tách `DEMO_WALLETS` ra `src/lib/` để dùng chung.

**C20. Những sửa nhỏ còn lại (P2, S mỗi việc)**
- **Holder trend:** "−0.6% in 29 days" → "−0.6% since {ngày của điểm đầu} (CoinGecko's 30-day chart)". Ngày lấy từ điểm đầu của `holderTrend()` trong `src/lib/token-math.ts`; hiện code chỉ trả `days`, cần trả thêm ngày bắt đầu.
- **Beta đo được:** hiện thêm số mẫu "measured from {samples} paired 4-hour candles" (`t.beta.samples`), để 1.00× không bị nghi là giá trị mặc định.
- **Nhãn nguồn headroom:** khi không cần quote thêm, đổi thành "headroom search (no extra quotes needed)" thay vì "quotes at 0 more sizes" (`addHeadroom()` trong `report.ts`).
- **Giờ trên trang chủ:** thêm ngày, ví dụ "4 Dec 2026, 04:41 UTC" (`field.generatedAt` trong `ice-field.tsx` và `live-field.tsx`).
- **Giá có nhiều số 0:** thêm cách đọc phụ "$2.02 per million Bonk" (`t.priceUsd × 1e6`).
- **Biển băng ở 390px:** ẩn nhãn chữ trong SVG, vì lưới bên dưới đã có đủ số.

**C21. Đối chiếu dữ liệu: USD1 và "ETH" (P1, S điều tra; không đoán)**
- **USD1:** nếu mint của USD1 (lấy từ `h.mint` trong báo cáo Binance) được CoinGecko xác nhận là stablecoin có tổ chức phát hành, thì thêm nó vào `STABLECOIN_MINTS`. Nếu không thêm, /limits phải nói rõ danh sách (C14).
- **"Ethereum" 880,149.1 với $15,273,166:** mở mint này trên CoinGecko onchain trước khi viết bất kỳ nhãn nào. Trong lúc chờ, dòng báo cáo hiện mint dạng 4…4 cạnh tên (như C11) để người đọc tự kiểm tra.
- **Lưu ý:** không ghi "fake" hay "bridged" nếu chưa có dữ liệu.

---

## 4. Đổi chữ theo từng trang

| Trang | Chữ hiện tại (nguyên văn) | Chữ đề xuất | Vì sao |
|---|---|---|---|
| Trang chủ, eyebrow (P2) | "Winter is coming to Solana. How thick is your ice?" | "A Solana winter check: how thick is your ice?" | Bản cũ nghe như dự báo sập giá (1/5). Vẫn giữ "winter" và "ice". |
| Trang chủ, đoạn dưới H1 (P0) | "Your wallet multiplies balance × last price. Thin Ice asks the market instead: a live Jupiter quote to sell each token into USDC, next to its CoinGecko market price. The gap is your thin ice." | Câu lớn: "Your wallet shows what your coins are worth at today's price. That isn't what you'd get if you sold. Thin Ice asks the market for a real sell price, live, and shows the gap." Dòng nhỏ bên dưới (giữ cho chuyên gia): "Balance × CoinGecko market price, next to a live Jupiter quote to sell into USDC." | Bản cũ mất 3/5 người ngay câu thứ hai vì có 4 thuật ngữ. |
| Trang chủ, label ô nhập (P0) | "Solana wallet or token address (read-only, nothing to sign)" | Giữ nguyên, thêm dòng mở được: "Where do I find an address?". Nội dung khi mở: "An address is a long code of letters and numbers (32–44 characters). In most wallet apps, tap Receive and copy it. It's public, like an account number for receiving: anyone with it can see the balances, but nobody can move funds with it. Don't have a wallet? You don't need one: try a coin or a public wallet below." | Blocker với 3/5 người. Hướng dẫn riêng cho Phantom (vị trí nút) cần chủ dự án tự kiểm tra trên app thật rồi mới thêm. |
| Trang chủ, dòng không có ví (P0) | "No wallet extension in this browser: paste any address above, or try a public wallet below." | "No wallet app found in this browser. That's fine: paste an address, or try a coin or a public wallet below." | "Wallet extension" là thuật ngữ, và trên điện thoại câu cũ đọc như ngõ cụt. |
| Trang chủ, chip coin (P0) | "Try a token:" | "Or try a coin everyone knows (sale sizes from $100):" | Trả lời câu hỏi "số tiền nhỏ của tôi thì sao" (4/5). Đúng với `LADDER_USD` bắt đầu từ 100. |
| Trang chủ, link Blink (P1) | "Check the ice from a link: Thin Ice as a Solana Blink →" | "Share a check as a link (for Solana apps that show Blinks) →" | Người mới không biết "Blink". |
| Trang chủ, caption biển băng (P0) | "Right now, 5 of 8 trending tokens can't take a $10k sale without thin ice; 1 crack or sink." | "Right now, 5 of the 8 coins trending on CoinGecko would lose more than 15% on a single $10k sale; 1 would lose more than half." | "1 crack or sink" không đọc được (4/5). Số khớp với `weak` và `broken` trong `ice-field.tsx` (ratio < 0.85; < 0.5). Bản chụp ngày 4/12: PQC 47.1% là Cracking. |
| Trang chủ, ghi chú biển băng (P0) | "each floe's thickness is what one live $10k Jupiter sale keeps, its size the pool liquidity" | "Each ice floe is one coin. Thicker = more of a $10k sale you'd keep. Bigger = more money in its trading pools." | "floe" và "pool liquidity" khó hiểu (4/5). |
| Trang chủ, ví mẫu (P0) | "No wallet to hand? Try a public one:" | "No wallet to hand? Try a public one. These belong to big organisations, so the numbers are huge and mostly about size: no small holder sells this much at once." | Giải tỏa nỗi sợ khi thấy số đỏ khổng lồ (4/5). |
| Trang chủ và báo cáo, Open water (P0) | "There is almost nobody to sell to right now." | "Selling all of it at once would find almost no buyers." | 5/5. Mô tả cỡ lần bán, không phải đồng coin (C4). |
| Báo cáo, tiêu đề (P0) | "6 of 11 positions are on thin ice." | "6 of 11 positions would lose more than 15% if each were sold all at once." | 5/5 (C1). |
| Báo cáo, ô 3 (P0) | "Lost to thin ice" / "100.0% of the screen value" | "Missing if sold all at once" / "99.99% of the screen value · a what-if, nothing was sold" | 5/5 đọc thành tiền đã mất. Ngoài ra, làm tròn thành 100.0% là sai. |
| Báo cáo, ô 2, dòng phụ (P0) | "sum of live Jupiter quotes into USDC" | "one live Jupiter quote per coin, whole amount at once, paid in USDC (a dollar coin)" | Nói rõ "một lần cho toàn bộ", để ghi chú ở C5 có nghĩa. |
| Báo cáo, headroom (P0) | "Only the first $344k sells cleanly · keeps 95%+" | "Up to $344k sells while keeping 95%+." Kèm ghi chú C5 khi bán ít được nhiều hơn. | Hậu tố cố định gây ra câu tự mâu thuẫn. |
| Báo cáo, headroom (P0) | "No clean exit: even a small sale loses 5%+ · keeps 95%+" | "Even a small sale loses more than 5%." | 4/5. |
| Báo cáo, AISM (P0) | "you keep 100%" (đứng cạnh $4.17 so với $3.91) | "you keep 100% (+6.6% above screen price)" | 4/5. Không giấu phần trội giá. |
| Báo cáo, cờ (P0) | "Your position equals 12227% of all its liquidity" | "This holding is worth about 122× all the money in its trading pools" | 5/5 (C8). |
| Báo cáo, cờ (P1) | "Low GeckoTerminal trust score (23/100)" | "Low GT Score, GeckoTerminal's trust score (23/100)" | Dùng một tên thống nhất với dòng "GT Score". |
| Báo cáo, cờ (P1) | "The issuer can still create more tokens" / "Your tokens can be frozen" | "The issuer can still create more of this coin" / "The issuer can freeze holders' coins" | Đây là ví của người khác, nên "Your" gây hiểu nhầm. |
| Báo cáo, banner (P0) | "Is this your wallet? Connect it to move thin positions into USDC. You sign every swap yourself; reading a report never needs a signature." | Không có ví: ẩn banner. Có ví: "Is this your wallet? Connect Phantom to see swap options. Nothing is swapped unless you approve it in your wallet; reading this report never needs a signature." | 5/5 thấy giống lừa đảo hoặc không có nút. |
| Báo cáo, chip dust (P2) | "62 dust or unpriced tokens not shown" | "62 tiny or unpriced coins not shown (under $0.50, or no market price)" | "dust" là thuật ngữ. |
| Báo cáo, winter (P2) | "−$7,948 vs selling today (31%)" | "The sell-everything value falls by $7,948 (31%)" | Bản cũ dễ nhầm với mức giảm của SOL. |
| Báo cáo, nguồn (P1) | "Where every number came from" (đoạn mở đầu) | Thêm câu đầu: "For anyone who wants to check our work: each line is one call to CoinGecko or Jupiter, with the time it was made." | Người đọc thường hiểu vì sao danh sách này có mặt, còn chuyên gia vẫn có đủ chi tiết. |
| Token, tiêu đề (P1) | "The ice under Bonk holds about $56k at once." | "You could sell up to about $56k of Bonk in one go and keep 95% of the screen value." | 4/5 đọc nhầm thành tổng giá trị Bonk. |
| Token, ladder (P0, qua C6) | "keeps 100%" → "$9,957 USDC" | "keeps 99.6%" | 5/5. Khớp với "Sizes quoted". |
| Token, ladder (P1) | "impact 0.63%" | "price moved 0.63%" (có tooltip "price impact") | "impact" không ai hiểu. |
| Token, whale (P1) | "Selling it all at once would pay $95k: it keeps 0.5%." | Giữ nguyên, thêm câu C13(d). | Trả lời câu hỏi "bán $18M được ít hơn bán $1M". |
| Token, Facts (P1) | "Mint authority Revoked" / "Freeze authority Revoked" / "GT Score 62 / 100" | Thêm vế giải thích như C13(c). | Revoked tốt hay xấu (2/5 hỏi rõ, 4/5 không biết từ). |
| Token, holders (P2) | "−0.6% in 29 days" | "−0.6% since {ngày đầu} (CoinGecko's 30-day chart)" | 5/5 thắc mắc 29 hay 30 ngày. |
| /check, eyebrow + đoạn đầu (P1) | "Solana Action · Blink" / "Thin Ice also speaks the Solana Actions spec. Any Action-aware client can turn this link, or any shared report link, into a card that measures a wallet or token in place." | "Read-only · nothing to sign" / "Some Solana apps can show a Thin Ice check right inside a post or chat, as a small card. This is that card: type any address and it answers with the same numbers as the site." | 5/5 không hiểu. Bản kỹ thuật chuyển vào "For developers". |
| /check, dưới thẻ (P1) | (chưa có) | "This card uses a $100k sale, so its numbers are lower than the home page's $10k view." | 4/5 tưởng số liệu mâu thuẫn. |
| /check, Dialect (P1) | "Unfurling Blinks inside X relied on Dialect's registry and dial.to, both offline since November 2026, so this page is the dependable way to try it." | Chuyển vào phần cho dev. Câu thay thế ở phần chính: "Some apps that used to show these cards have stopped; this page always works." | Câu cũ làm site trông như hỏng (3/5). Sự thật vẫn được giữ, chỉ đổi chỗ. |
| /limits, mới (P0) | (chưa có) | "**Which markets count.** Sell prices come from Jupiter, which routes through Solana's on-chain trading pools. Order books on centralised exchanges like Binance or Coinbase are not included, so a very large holding can show as 'open water' here and still be sellable there over time." | Nhà báo và giám khảo nêu ra. Đây là điều kiện để trích dẫn được. |
| /limits, mới (P0) | (chưa có) | "**Why a bigger sale can pay less.** When a sale is many times bigger than the pools can take, one quote for all of it can come back lower than a quote for part of it. That's why each report also shows the largest single sale that keeps 95%." | 3/5, trong đó có blocker của nhà báo. |
| /limits, winter (P0) | "stablecoins are held at $1" | "USDC, USDT, PYUSD and USDS are held at $1; other dollar coins are measured like any token" | 5/5. Đúng với `STABLECOIN_MINTS`. |
| /limits, headroom (P0) | "For your 4 largest positions, Thin Ice asks Jupiter…" | "For the 4 largest positions that have a sell quote (stablecoins skipped), Thin Ice asks Jupiter…" | Đúng với `addHeadroom()` (2/5). |
| Header (P1) | "How it works" → /limits; "Get a Solana wallet ↗" | "How it works" → /how-it-works; bỏ nút tải ví (đã chuyển vào phần trợ giúp ở ô nhập) | 3/5 thấy giống phễu bán hàng. |

---

## 5. Glossary (định nghĩa tiếng Anh dùng trên site, ghi chú tiếng Việt cho chủ dự án)

| Thuật ngữ | Định nghĩa trên site (1 dòng) | Ghi chú |
|---|---|---|
| Wallet address | A public code (32–44 letters and numbers) that identifies a Solana account. Anyone can look at its balances; nobody can move funds with it. | Giống số tài khoản để nhận tiền, không phải mật khẩu. |
| Token / coin | A digital asset on Solana. Anyone can create one. | |
| Mint (address) | A coin's unique ID on Solana. Two coins can share a name but never a mint. | Giải thích vụ PQC trùng tên. |
| SOL | Solana's own currency. | |
| USDC | A digital dollar: 1 USDC is meant to be worth $1. Thin Ice prices every sale in USDC. | |
| Stablecoin | A coin designed to stay at $1. | |
| CoinGecko | A price-data company. Thin Ice uses its market prices and token facts. | Thẻ "CG". |
| Jupiter | A Solana service that finds the best price to swap one coin for another across many trading pools. Thin Ice asks it for prices; it doesn't trade. | Thẻ "JUP". Khác với đồng coin JUP. |
| Quote | A live price offer: "sell this much now and you'd get this much". Nothing is sold. | |
| On screen | Balance × CoinGecko market price: what most wallet apps show. | |
| If you sold everything now | What one live quote would pay for the whole amount of each coin, at once. | |
| Missing if sold all at once | On screen minus that sale value. A what-if, not a loss. | Thay cho "Lost to thin ice". |
| Trading pool / liquidity | A shared pot of two coins that people trade against; liquidity is the money in it. Small pots move a lot on every sale. | |
| Floe / ice states | Thin Ice draws each coin as an ice sheet. Thicker = you keep more of the screen value. Solid ≥97%, Firm 85–97%, Thin ice 50–85%, Cracking 5–50%, Open water under 5% or no buyer. | Các ngưỡng lấy từ `ICE_THRESHOLDS`. |
| Clean sale / headroom | The largest single sale that still keeps 95% of its screen value, found with real quotes. | |
| Depth ladder | The same coin quoted at $100, $1k, $10k, $100k and $1M, to show where the ice gets thin. | |
| Price impact | How much a sale moves the price against you. | |
| Route ("via …") | The trading pools Jupiter would sell through (e.g. Whirlpool, Scorch). | |
| Dust | Holdings worth under $0.50; counted but not quoted. | |
| Position / holding | How much of one coin a wallet has. | |
| GT Score | GeckoTerminal's (CoinGecko's on-chain arm) 0–100 trust score. Thin Ice flags under 30. | |
| Mint authority | Whether someone can still create more of this coin. "Revoked" = no one can. | |
| Freeze authority | Whether someone can freeze holders' coins. "Revoked" = no one can. | |
| Top 10 holders own | Share of all coins held by the 10 biggest wallets. | |
| Market cap / FDV | Price × coins in circulation / price × all coins that will ever exist. | |
| Moves 1.03× SOL | Over 30 days, this coin moved about 1.03 times as much as SOL. Past behaviour, not a forecast. | |
| On-chain | Recorded on Solana's public ledger. | |
| Read-only / sign | Thin Ice only reads public data. "Signing" means approving a transaction in your wallet, which reading a report never needs. | |
| Custodial | Holding someone's funds. Thin Ice never does. | |
| Program (holder) | An account run by code (a pool, vault or lock), not a person. | |
| LP, lock, vesting, burn | Labels for coins held in pools, locked, released over time, or destroyed. Thin Ice skips them when picking "the biggest wallet". | |
| Blink / Solana Action | A link that some Solana apps turn into a small interactive card. | |

---

## 6. Những gì KHÔNG đổi, và vì sao

- **Ẩn dụ băng và 5 trạng thái, cùng ngưỡng 97/85/50/5.** Cả 5 người khen bảng chú giải. Ngưỡng nằm trong `ICE_THRESHOLDS`, có test, và /limits đã công bố là "Thin Ice's judgement". Đổi ngưỡng sẽ làm lệch thẻ chia sẻ, test và câu trên /limits.
- **Ba ô tổng và định nghĩa "If you sold everything now".** Định nghĩa vẫn là một quote cho toàn bộ số lượng. Phần mới chỉ thêm ghi chú (C5), **không** thay tổng bằng con số đẹp hơn.
- **Số đỏ lớn.** Giữ con số và màu, chỉ đổi nhãn. Giấu số đi sẽ làm mất câu chuyện.
- **Chi tiết cho chuyên gia, đều cách một lần bấm:** "Why? See the evidence", "Sizes quoted", "Where every number came from", thẻ nguồn trên từng con số. Nhà báo và giám khảo coi đây là lý do họ tin site.
- **Ví mẫu Jupiter Community Cold Wallet và Binance 3.** **Không** thay bằng "ví nhỏ của một người bất kỳ": như vậy là soi ví cá nhân, và cũng không được bịa ví. Thay vào đó, dẫn người đọc sang thang độ sâu bắt đầu từ $100.
- **Câu cảnh báo whale** ("none would sell this way in one go") và **mục "Quotes move" trên /limits**.
- **Lời trấn an:** read-only, no trackers, not financial advice.
- **Component `Untrusted`.** Tên coin vẫn render dạng text node đã làm sạch. C18 chỉ thêm fallback, không nới lỏng.
- **Tính năng swap của chủ ví (`step-to-solid.tsx`).** Đây là "hành động" của bài nộp hạng mục consumer. Chỉ đổi câu mời (C9), không bỏ.
- **Không thêm dữ liệu sàn tập trung.** App không có nguồn dữ liệu đó. Cách đúng là **nói rõ** nó không được tính (C14), không ước lượng.
- **Không dùng chữ "scam", "rug", "fake"** cho bất kỳ coin nào, kể cả PQC trùng tên hay "ETH" có giá lạ. Chỉ nêu sự thật (mint, giá, nguồn).
- **Không có động từ khuyên mua hay bán** trong các câu mới. Câu "In plain words" chỉ mô tả.

---

## 7. Danh sách ưu tiên (khoảng 2 ngày làm)

### P0: bắt buộc, tác động lớn nhất cho người mới (khoảng 1 ngày)
| # | Việc | Component / chữ | Công sức |
|---|---|---|---|
| 1 | Báo cáo ví: tiêu đề khớp với chip; đổi nhãn "Missing if sold all at once"; hộp "In plain words"; dòng chú thích thẻ CG/JUP | C1, C2, C3, C7 (chú thích) | M |
| 2 | Sự thật trên từng dòng: Open water nói về cỡ lần bán; dòng headroom; ghi chú "bán ít được nhiều hơn" từ `headroom.probes`; hàm `keepText` chung (99.6%, under 0.1%, +6.6%) kèm unit test | C4, C5, C6 | M |
| 3 | Cờ thanh khoản viết bằng lời thường ("122×") và "This holding" | C8 | S |
| 4 | Trang chủ: đoạn "In plain words"; trợ giúp tìm địa chỉ; chuyển bảng chú giải lên; câu dẫn cho ví mẫu và chip coin; caption biển băng; phân biệt PQC trùng tên | C10, C11, mục 1 bước 3–9 | M |
| 5 | OwnerBanner: bỏ "Connect it" khi không có nút bấm, đổi câu mời | C9 | S |
| 6 | /limits: phạm vi Jupiter; "why a bigger sale can pay less"; danh sách stablecoin; luật headroom | C14 | S |

### P1: nên làm (khoảng 1 ngày)
| # | Việc | Công sức |
|---|---|---|
| 7 | Glossary: `lib/glossary.ts` + `<Term>` mở tại chỗ | M |
| 8 | Trang /how-it-works, header trỏ tới nó | M |
| 9 | /check: phần cho người thường trước, phần cho dev gập lại, ghi chú $100k | S |
| 10 | Trang token: tiêu đề mới, "In plain words", giải thích Facts, so sánh whale | M |
| 11 | Thẻ nguồn hiện "CoinGecko" / "Jupiter"; đổi chữ các cờ GT, mint, freeze | S |
| 12 | Dòng "who made this / no fee" (chủ dự án xác nhận và điền); bỏ "Get a Solana wallet" khỏi header | S |
| 13 | Đối chiếu dữ liệu USD1 và "ETH" (C21) | S |

### P2: nếu còn thời gian
Gồm: tên toàn ký hiệu (C18); nhãn Binance 3 trong danh sách holder (C19); các sửa ở C20 (ngày cho holder, số mẫu beta, "0 more sizes", ngày trên trang chủ, "$2.02 per million", nhãn SVG ở 390px); eyebrow "winter"; chip "dust"; câu winter "falls by". Mỗi việc S.

---

## 8. Cách kiểm tra lại

**Ai đọc:** 5 người đọc **mới, chưa biết gì** (không nhớ lần đọc trước), cùng 5 persona và cùng độ rộng màn hình (390 / 1440).

**Đọc gì:** site **live** sau khi deploy, đúng các trang: trang chủ, /w ví Jupiter, /w ví Binance 3, /t Bonk, /check, /limits, và /how-it-works nếu đã làm. Ghi lại thời điểm chụp. Mọi số trích trong báo cáo phải kèm giờ, vì số live sẽ khác số ngày 4/12.

**Mỗi người nộp:** cùng khuôn JSON như lần này (oneSentence, wouldUse, lostPoints, unknownTerms, misreadNumbers, trustGaps, whatWorked).

**Tiêu chí đạt (tất cả phải đúng):**
1. ≥ 4/5 câu tóm tắt một dòng nêu đúng "what you'd actually get if you sold, vs what the screen shows".
2. **0 lỗi blocker** ở bất kỳ người nào.
3. **0/5** đọc ô thứ ba thành tiền đã mất.
4. **0/5** cho rằng SOL hoặc USD1 không bán được với số tiền bình thường.
5. **0/5** báo lệch giữa tiêu đề "N of M" và chip.
6. **0/5** coi "bán nhiều được ít" là mâu thuẫn chưa giải thích. Được phép nhắc đến nếu họ tự diễn đạt lại đúng lời giải thích trên site.
7. Cả 3 persona không rành (chưa dùng crypto, sinh viên, điện thoại) tìm được phần trợ giúp địa chỉ trong **một lần bấm**, và nói đúng địa chỉ có an toàn để chia sẻ không.
8. ≥ 3/5 nói được /check dùng để làm gì.
9. **0** phàn nàn về làm tròn (100% so với 99.6%) và về PQC trùng tên.
10. "Lời trấn an" và "Bonk ladder" vẫn có mặt trong whatWorked của ≥ 4/5 người, để chắc không làm hỏng phần đang tốt.

**Kiểm tra truy nguồn (chủ dự án tự làm, khoảng 15 phút):**
- Chọn 10 con số trong các khối mới (In plain words, ghi chú bán ít được nhiều hơn, "122×", "+6.6%"). Mỗi số phải tính lại được từ một dòng trong "Where every number came from" của cùng trang, cùng giờ.
- Số nào không truy được thì bỏ.

**Kiểm tra tự động:**
- `npm test` (vitest) có thêm test cho `keepText`, cho phép đếm trong tiêu đề, `bestPayout` từ probes, và chữ của cờ thanh khoản.
- `npm run lint` và `npm run build` sạch.
- Kiểm tra ở 390px: không có cuộn ngang, phần trợ giúp địa chỉ mở được bằng bàn phím và trình đọc màn hình.

---

## 9. Chỉnh sau phản biện (4/12, bản chốt để thực hiện)

Hai agent phản biện đã đọc plan này cùng code và các trang chụp. Mục này **thắng** các mục trên khi hai bên khác nhau.

### 9.1 Phải sửa trước khi code
1. **`bestPayout` (C5):** chỉ tính các probe có `sizeUsd` < giá trị vị thế, và chỉ khi `exit.ratio` < `HEADROOM_TARGET`. Nếu không, SOL $291.65 trong ví Jupiter sẽ hiện "bán ít được nhiều hơn" với ~$950k. Test dùng đúng hình dạng probe của SOL (đạt, chạm trần) và AISM (ratio > 1).
2. **Hai hàm định dạng riêng:** `keepText` cho tỉ lệ giữ lại, `missingText` cho phần hụt. `missingText` không bao giờ hiện 100% khi còn tiền về; thêm chữ số đến khi < 100 (Jupiter: 99.99%). Test với cặp số chụp ngày 4/12 (Jupiter 99.9935%, Binance 98.1%).
3. **Không nói về "người mua":** app đo tỉ lệ quote trả về, không đếm người mua. Open water = "One sale of all of it would get back less than 5% of the screen value." Chip trên dòng báo cáo ghi kèm cỡ lần bán: "Open water · for all 9.3M SOL at once".
4. **Không giải thích nguyên nhân** khi bán nhiều được ít hơn: chỉ nêu quan sát "Jupiter's quote for the whole amount came back lower than its quote for $344k. Thin Ice shows each quote as Jupiter returned it." Câu đầy đủ xuất hiện một lần; các dòng sau dùng một dòng ngắn có số và chữ "Why?".
5. **Tiêu đề báo cáo:** H1 ngắn khớp với chip ("6 of 11 positions are below firm ice"), câu dài làm câu phụ. Thống nhất từ ngữ với ô 3 (không dùng "lose" ở tiêu đề khi ô 3 đã bỏ chữ "Lost").
6. **"In plain words" của báo cáo** sinh từ `totals.dustCount`, `totals.unpricedCount` và cảnh báo `MAX_QUOTED` ("each of its 25 largest coins"), không nói "each coin".
7. **/limits:** sửa câu "We stop measuring at $1.0M" (headroom có thể ra $9.0M khi tìm ngược xuống); không hứa gì về sàn tập trung ("Thin Ice can't see whether it would sell there").
8. **Ngân sách chữ:** mỗi khối "In plain words" tối đa 2 câu, 40 từ; mỗi ý trấn an chỉ một lần mỗi trang; thêm một câu thì gập hoặc bỏ một câu cũ.
9. **Bảng chú giải trên 390px:** không đẩy phần bấm được xuống dưới. Dưới ô nhập chỉ đặt một hàng 5 chip gọn (tên + khoảng %); bộ 5 thẻ đầy đủ giữ ở chỗ cũ.
10. Các nit đã nhận: FDV = price × total supply; "dust" bị loại khỏi tổng; beta "(capped at 3×)"; "top 8 trending Solana tokens" lấy từ `slabs.length`; câu headroom là "at least $56k (under $75k)"; "122× everything in its trading pools (both sides)"; tên CJK/Cyrillic không bị gọi là "unreadable" (dùng `/[\p{L}\p{N}]/u`); không có ví dụ mint bịa ("PQC · {4 ký tự đầu của mint}").
11. **UTM `utm_source=thin-ice&utm_medium=referral`** ở link CoinGecko cạnh dòng "No trackers": bỏ chữ referral hoặc bỏ UTM. Chủ dự án quyết; mặc định: bỏ UTM.

### 9.2 Thêm để người mới *làm được việc* (lens "people mainly use it to do something")
- **P0 · Ô "How much do you hold?" trên trang token:** người mới nghĩ "tôi có $300 BONK", không nghĩ theo các nấc cố định. Dùng route có sẵn `/api/quote` (một quote Jupiter live cho đúng số đó), hiện "A $300 sale keeps 99.6% · $298.80", có thẻ nguồn. Không mô hình, không nội suy.
- **P0 · Tìm coin theo tên:** ô nhập nhận tên/ticker, gợi ý từ danh sách token Thin Ice đã có (trending + ví dụ). Nếu dùng CoinGecko search thì gọi phía server, lọc token Solana; key không ra trình duyệt.
- **P0 · Lối vào trên điện thoại:** thay câu "No wallet extension in this browser" bằng nút "Open in Phantom" (deep link mở lại đúng trang trong trình duyệt của Phantom) và nút "Paste" cạnh ô nhập.
- **P0 · Trợ giúp địa chỉ** nói luôn trường hợp coin nằm trên sàn: "If your coins are on an exchange like Coinbase or Binance, there is no address to check here: try the coin's name instead."
- **P1 · Màn hình cho ví rỗng, ví chỉ có SOL, địa chỉ 0x… (EVM) hoặc địa chỉ sai**, mỗi trường hợp một câu rõ ràng và một bước tiếp theo.
- **P1 · Bước tiếp theo cuối mỗi báo cáo và trang token:** ô "Check your own wallet or a coin" (vòng lặp của người mở link chia sẻ).
- **P1 · Gập các dòng < $10 "no buyer"** thành một nhóm mở ra được; rút gọn địa chỉ đầu báo cáo thành "EXJH…Hm6T" + nút copy + Solscan.

### 9.3 Video demo trên landing page (chủ dự án, 4/12: "Giám khảo vào các web trước tiên")
Giám khảo mở site trước, video Superteam xem sau hoặc không xem. Cả ba site đã có `public/demo.mp4` nhưng trang chủ chưa nhúng.
- Một khối "Watch the 3-minute demo" ngay dưới hero, có link "▶ Watch the 3-min demo" trong hero cuộn xuống đó.
- `<video controls preload="none" playsinline poster=…>`: không tự phát, không tải 10–20MB trước khi người xem bấm; poster là một khung hình rút từ chính video (ffmpeg), có ghi độ dài.
- Áp dụng: Thin Ice (nhúng ngay; file thay sau khi quay lại video), Stairwell và RDI (nhúng video hiện có; RDI sẽ cắt lại ~14/12), Tripwire khi có video (~9–10/12).
- Kiểm tra: không cuộn ngang ở 390/1440, Lighthouse không bị chặn bởi video (preload none), phát được trên Edge và điện thoại.

### 9.4 Ước lượng lại công sức
P0 (gồm 9.1 và phần P0 của 9.2) khoảng 2 ngày; P1 khoảng 1,5 ngày. Nếu thiếu thời gian: cắt glossary popover (để glossary dạng chữ trên /how-it-works), giữ /how-it-works, /check và trang token.
