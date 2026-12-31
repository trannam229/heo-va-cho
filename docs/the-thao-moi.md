# Bảy trò thể thao mới, độ nhạy cao

Yêu cầu của người dùng: thêm đánh khăng, bóng chày, đấu kiếm, tennis, pickleball và vài trò tự nghĩ; **độ nhạy cao**; **cử động phải giống thật** (cả động tác người chơi làm lẫn động tác nhân vật trên màn hình).

## 1. Chọn trò

| id | Tên | slug | Vì sao |
|---|---|---|---|
| `tennis` | Tennis | `tennis` | người dùng nêu |
| `pick` | Pickleball | `pickleball` | người dùng nêu; chung lõi vợt với tennis, khác vật lý và luật |
| `chay` | Bóng chày | `bong-chay` | người dùng nêu; một người ném, một người đánh |
| `khang` | Đánh khăng | `danh-khang` | người dùng nêu; trò dân gian, ba kiểu đánh khác hẳn nhau |
| `kiem` | Đấu kiếm | `dau-kiem` | người dùng nêu; kiếm đi theo tay liên tục |
| `gon` | Bắt luân lưu | `bat-luan-luu` | tự nghĩ: camera nhìn rõ nhất hai bàn tay trên mặt phẳng, nên nhạy nhất |
| `con` | Ném còn | `nem-con` | tự nghĩ: hội Sa Pa, quay còn rồi thả tay, hợp chủ đề |

Để sau: bóng bàn (dùng lại lõi vợt). Bỏ: đấm bốc (cú đấm thẳng vào ống kính là hướng một camera nhìn kém nhất), bowling, golf (chậm, không cần độ nhạy).

Tất cả là mô-đun trò hội (`js/party/<id>.js` + `<id>-view.js`), kind `vs`, tối đa 2 người. Nhờ vậy có sẵn: 4 mức độ khó khi đấu máy (`SKILL`), hai người, bảng xếp hạng, màn hướng dẫn, bài kiểm tra `basics`.

## 2. Lõi nhạy (làm trước, mọi trò dùng chung)

Đo bằng người giả lập (`test/human.mjs`), từ giữa cú vung tới lúc game biết, chưa tính độ trễ camera: cú rộng 0,2 s mất 53 ms ở 24 fps, 23 ms ở 60 fps. Cú nhỏ (30% biên độ, 0,35 s) mất 148 ms và chỉ bắt được 11/20.
Nguyên nhân: camera xin 30 fps; `tick()` chặn dưới 28 ms; `Swing` chạy trên điểm đã làm mượt và đòi đi 0,8 SW, nhanh 6,5 SW/s; mốc thời gian là lúc ảnh tới, không phải lúc chụp.

**2.1 Camera nhanh** (`camera.fast = true`, chỉ bật với trò có `PARTY[id].fine`; các trò cũ không đổi gì):
- xin `frameRate: { ideal: 60 }` ở 640x480; máy không có thì trình duyệt tự lùi. Đổi giữa trò thường và trò nhanh thì mở lại camera như `lens()` đang làm.
- khoảng cách tối thiểu giữa hai lần nhận diện 14 ms thay vì 28; hệ số `cost * 1.4` thành `1.05`. Vẫn chỉ một ảnh trên đường.
- mốc thời gian = `metadata.captureTime` của `requestVideoFrameCallback` nếu có và nằm trong 0..200 ms trước `now`; không có thì `now - 45 ms`.
- ở chế độ nhanh worker chuyển sang `lite` khi trung vị một ảnh vượt 18 ms (thay vì 40), vì 60 ảnh thô hơn vẫn hơn 25 ảnh đẹp.

**2.2 `js/stroke.js`**, thuần toán, không DOM, chạy trong Node. Mỗi `Body` có `body.reach` (hai tay), được nạp điểm **thô** trước OneEuro, chỉ khi `tracker.fine`.
- Đệm vòng 0,6 s mỗi tay: vị trí cổ tay so với giữa hai vai theo SW (x sang phải màn hình, y LÊN), khuỷu, ngón trỏ (điểm 19/20), độ rộng vai. Loại điểm nhảy (nhanh quá sức người rồi quay lại ở ảnh sau). Mất cổ tay vì nhoè thì dựng từ khuỷu.
- Vận tốc bằng khớp bậc hai trên cửa sổ khoảng 50–70 ms có trọng số, không lấy hiệu hai ảnh: ở 60 fps nhiễu của hiệu hai ảnh khoảng 3 SW/s.
- `at(hand, t)`: vị trí tại thời điểm t; nội suy Hermite trong quá khứ, **dự đoán** tối đa 90 ms về trước bằng vận tốc và gia tốc giảm dần. Nhân vật và vợt/kiếm vẽ theo `at(now)`, nên bám tay mà không thấy trễ.
- `line(hand)`: hướng dụng cụ, từ khuỷu→cổ tay và cổ tay→ngón trỏ. `extend(hand)` 0..1: tay duỗi về phía ống kính (cánh tay ngắn lại trên ảnh, bàn tay to ra). `coil` -1..1: vai xoay (độ rộng vai so với lúc đứng thẳng, dấu theo vai nào gần hơn từ `worldLandmarks` nếu có, không thì theo hướng tay).
- Sự kiện `start` {hand, t, dir}: tay vừa bắt đầu vung. Bắn sớm để hình và tiếng phản ứng ngay; chưa tính điểm.
- Sự kiện `stroke` {hand, two, t, x, y, dx, dy, speed, arc, side, from}: t = lúc tay nhanh nhất (nội suy giữa các ảnh), hướng, tốc độ SW/s, vị trí, hai tay cùng cầm hay một tay, tay bắt đầu ở bên thuận hay trái của thân.
- Ngưỡng theo nhiễu đo được của chính người đó, không phải một con số chung: người vung nhẹ, trẻ em, người ngồi xa đều được tính. Một cú là một sự kiện. Cú kéo tay về không phải một cú đánh.
- **Lùi giờ:** mọi luật chấm theo `t` thật của cú đánh (`age`), không theo lúc nghe tin. Bóng tới lúc T thì chờ tới T + cửa sổ muộn rồi mới tính trượt. Khi biết tin muộn, hình bắt kịp: đường bóng bắt đầu từ thời điểm thật và chạy nhanh hơn trong 80 ms đầu, không giật.

Mục tiêu, phải có trong `test/stroke.test.mjs` (đo ít nhất 20 hạt giống, in số thật bằng `-v`):

| | 60 fps | 30 fps | 15 fps |
|---|---|---|---|
| cú rộng 0,2 s: giữa cú tới lúc báo `stroke` | ≤ 40 ms | ≤ 65 ms | ≤ 130 ms |
| `start` so với lúc tay bắt đầu đi | ≤ 60 ms | ≤ 80 ms | – |
| cú nhỏ (30% biên độ, 0,2–0,35 s) bắt được | ≥ 95% | ≥ 95% | ≥ 80% |
| sai số của `t` (độ lệch chuẩn) | ≤ 12 ms | ≤ 20 ms | ≤ 40 ms |
| sai hướng, trung vị | ≤ 12° | ≤ 15° | ≤ 25° |
| báo nhầm trong 60 s đứng yên, bước ngang, nhún, gãi đầu, giơ tay chậm | 0 | ≤ 1 | ≤ 1 |

Không đạt thì báo số thật và lý do; không hạ mục tiêu trong im lặng.

**2.3 Đầu vào cho trò:** `read()` và `idle()` của `js/moves.js` có thêm `fine`: `{ at(hand, ahead), line(hand), extend(hand), coil, x }` (x: thân bước sang bên bao nhiêu SW so với chỗ đứng), và các sự kiện `start`, `stroke` nằm trong `ev` có `age`. Bot và phím tạo ra đúng các thứ đó, để luật chỉ có một đường.

**2.4 Cử động giống thật của nhân vật:** `js/heroes.js` + `pose()` trong `js/party.js`, thêm tuỳ chọn mà không đổi các trò cũ:
- `feet: { L: [x, z, nhấc], R: [...] }` đặt từng bàn chân (bước vào bóng, chùng gối, lao người); `hips`: hông xoay riêng với ngực; `sink`: hạ hông.
- `tool: { L|R: [dx, dy, dz] }`: hướng của dụng cụ trong tay, tách khỏi cẳng tay (cổ tay gập và trễ).
- `js/party/form.js`: thư viện thế người, hàm thuần `form(tên, k, { hand, power, height, reach })` trả về mảnh pose. k: 0 lấy đà, 0,5 chạm, 1 hết đà. **Chuỗi lực:** chân đạp → hông xoay → vai → khuỷu → cổ tay → dụng cụ, mỗi khâu trễ sau khâu trước 25–45 ms; trọng tâm chuyển chân sau sang chân trước; sau khi chạm phải có theo đà và hồi thế, không dừng khựng. Các thế: `forehand`, `backhand` (hai tay), `slice`, `volley`, `serve`, `smash`, `dink`; `bat`, `pitch`; `flip`, `toss`, `tap` (khăng); `guard`, `cut`, `thrust`, `parry`, `lunge`; `keeper`, `dive`; `whirl`, `release`.
- **Pha trộn:** tay người chơi thật quyết định vị trí tay nhân vật (`fine.at` dự đoán, qua `hold`); `form` thêm những gì camera không thấy (hông, chân, theo đà, độ trễ của dụng cụ) và kéo dụng cụ đúng vào điểm chạm trong 60 ms quanh lúc chạm. Người chơi giơ tay kiểu gì thì nhân vật giơ kiểu đó.
- Chia hình cho hai người: `view.stacked(G)` trả `'cols'` thì hai hình cạnh nhau trên màn ngang, chồng nhau trên màn dọc; `true` giữ như cũ. Chữ của hai nửa do `view.berths` cho, mặc định như thuyền.

## 3. Luật từng trò

Một ván 25–110 s (bài `basics` đòi). Trò lượt thì đổi lượt nhanh, không ai đứng chờ quá 6 s.

**Tennis.** Nhìn từ sau lưng mình; hai người thì chia hình `cols`. Nhân vật tự chạy tới bóng (nhún tách chân lúc đối thủ chạm bóng, bước ngắn chỉnh chân, bước chéo khi xa). Người chơi vung như thật:
- hướng bóng = thời điểm + hướng vung: sớm thì chéo sân, muộn thì dọc dây; độ xoáy = tay đi từ thấp lên (topspin, bóng vồng rồi cắm) hay từ cao xuống (cắt, bóng thấp và trôi); lực = tốc độ tay. Mạnh mà lệch giờ thì ra ngoài hoặc rúc lưới.
- thuận hay trái tay do tay bắt đầu bên nào của thân; hai tay cầm thì trái tay hai tay.
- giao bóng: tay kia tung lên, tay vợt đánh từ trên xuống. Bóng cao thì đập. Bóng nảy một lần, vật lý có lực cản và Magnus.
- tính điểm 15-30-40, một game, 40 đều thì một điểm quyết định.

**Pickleball.** Sân nhỏ, bóng nhựa thủng lỗ (cản lớn, nảy thấp), vợt đặc kêu "póc". Giao dưới hông. Luật hai lần nảy; vùng bếp 2,1 m trước lưới không được bắt vô-lê. Cú nhẹ (dink) phải thắng được cú mạnh khi đứng ở bếp: đây là trò của tay êm, nên thang lực ở tốc độ thấp phải mịn. Mỗi pha một điểm, tới 7.

**Bóng chày.** Luân phiên: một bên ném 5 quả, đổi vai, hai hiệp; quả cuối nhân đôi.
- Đánh: hai tay cầm gậy cạnh vai, vung ngang. Lệch giờ quyết định bóng sang trái hay phải sân, chênh cao giữa đường gậy và bóng quyết định bóng bổng hay là là, tốc độ tay quyết định xa. Trúng tâm trong ±25 ms. Không vung bóng xấu thì được lợi. Hãm gậy giữa chừng không tính vung.
- Ném: vung tay qua vai. Tốc độ tay = tốc độ bóng; tay đi chéo thì bóng xoáy; hướng vung = góc bóng.
- Điểm: 1 đến 4 gôn theo độ xa; home run có pháo giấy, quay chậm.

**Đánh khăng.** Có lỗ khăng trên nền đất, khăng cái dài, khăng con ngắn. Ba màn đúng như trò thật, mỗi màn hai người đổi nhau: (1) *hất*: gậy luồn dưới khăng con gác ngang lỗ, hất từ dưới lên; (2) *tung đánh*: tay kia tung khăng con, tay gậy đánh ngang khi nó rơi tới tầm; (3) *gà*: gõ đầu khăng con cho bật lên, rồi đánh tiếp ngay trong không trung, hai cú trong một nhịp. Đối thủ đứng xa giơ hai tay bắt đúng lúc đúng chỗ: bắt được thì cú đó mất điểm. Xa bao nhiêu gậy được bấy nhiêu điểm. Khăng con xoay tít khi bay.

**Đấu kiếm.** Nhìn qua vai mình; hai người thì `cols`. Kiếm gỗ có tua. Kiếm theo tay từng khung hình.
- Tấn công: chém xuống, chém ngang trái, ngang phải, hất lên, đâm (`extend` tăng nhanh). Đường chém là đường tay đi thật.
- Đỡ: lưỡi kiếm phải nằm vắt qua đường chém (góc cắt ≥ 40°, đúng bên, đúng tầm cao) lúc kiếm tới; không phải bấm một nút đỡ. Đỡ đúng thì được 0,6 s phản đòn, người chém bị khựng.
- Né: bước sang bên né chém xuống và đâm, cúi né chém ngang cao.
- Vung loạn không được lợi: chém liên tục thì yếu dần, và hở lúc thu kiếm.
- Bot lộ đòn bằng dáng người (vai, hông) trước 0,25–0,6 s tuỳ mức. Trúng 6 lần trước thì thắng, hoặc hơn điểm khi hết 60 s.

**Bắt luân lưu.** Hai thủ môn, hai khung thành cạnh nhau, cùng đón những cú sút như nhau, nên không ai chờ. Người tuyết sút lộ hướng bằng dáng chạy và chân trụ. Bàn tay trên màn hình đúng chỗ bàn tay thật (dự đoán tới lúc bóng tới); hai tay chạm là bắt dính (3), một tay là đẩy (2), đầu ngón tay là sượt cột (1). Bước hoặc nghiêng người sang bên thì nhân vật bay người. Sút nhanh dần từ 1,1 s xuống 0,5 s; có bóng xoáy, bóng đổi hướng, bóng giả. Khoảng 16 quả.

**Ném còn.** Cây nêu cao, vòng giấy ở đỉnh; hai người đứng hai bên ném cùng lúc như hội thật. Quay quả còn bên cạnh người (thêm đà, tua bay thành vòng), rồi vung lên: thả ở lúc tay nhanh nhất, góc và tốc độ theo đúng tay lúc đó. Có gió, xem dải cờ trên cây nêu. Lọt vòng 3 điểm, xuyên thủng giấy hồng tâm 5 điểm, chạm vòng 1. Vòng hạ dần hoặc lắc về cuối. 60 s.

## 4. Phím

Trái, phải, lên, xuống, chơi được cả bảy trò; giữ rồi nhả để lấy lực khi cần. Hai người một bàn phím như hiện có.

## 5. Xong nghĩa là

- `node test/<id>.test.mjs` qua: `basics`, luật từng cạnh, phím, và **người giả lập trước camera giả lập** (`people` / `Room`) ở 60, 30 và 15 fps, một người và hai người, trẻ em, ngồi gần.
- Bot thắng 6/8 ở mức Không thể trước người chơi 0,6; mức Dễ thua người chơi 0,6 (bài trong `test/scores.test.mjs`).
- Mọi bài kiểm tra cũ vẫn qua. Các trò cũ không đổi cảm giác.
- Nhìn bằng mắt ảnh chụp từ `/?debug`: dáng lấy đà, chạm, theo đà đều ra người thật đang chơi môn đó; dụng cụ không xuyên thân; bàn chân không trượt.
- Phim hướng dẫn 3 đoạn mỗi trò bằng `tools/clips.mjs`, chữ tiếng Anh trong `js/en.js`, trang làm lại bằng `node tools/pages.mjs`.
