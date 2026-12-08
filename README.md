# 3D Studio Book Mockup

即時 3D 網頁書本設計 Mockup 與影樓級攝影匯出工具。  
Real-time 3D web-based book design mockup studio with studio softbox lighting, tactile paper textures, auto-detected hot-foil stamping, and HD transparent video export.

**Live Demo (GitHub Pages):**  
https://zacchoy202043-sketch.github.io/3d-book-mockup/

---

## 主要功能 Features

- **貼圖上傳與裁切適配**：獨立上傳封面（Front）、書脊（Spine）與封底（Back），支援 `Cover` / `Contain` / `Stretch` 適配模式。
- **精裝與一體成型圓弧平裝**：
  - **精裝 Hardcover**：書殼微圓倒角、書脊弧度與壓槽凹痕（French groove）、內縮書頁磚及上下布邊。
  - **平裝 Paperback**：連續 `C¹` 平滑 U 型包覆，封面 ↔ 書脊 ↔ 封底無縫圓弧過渡，支援即時調整書脊弧度（mm）。
- **8 款封面質感（無紋 / 有紋）**：
  - 無紋：`無紋啞面`、`無紋絲光`、`無紋光面`
  - 有紋（切線空間法線貼圖 + 深淺滑桿）：`微細紙紋`、`水彩棉紙`、`直條萊妮`、`精裝布紋`、`荔枝皮紋`
- **智能燙金工藝（Hot-Foil Stamping）**：上傳封面或書脊燙金圖，系統自動偵測透明背景 PNG、白底深色菲林或黑底遮罩，渲染高金屬度反光與壓凹邊緣質感（支援經典金、香檳金、玫瑰金、亮銀、古銅及自訂金屬色）。
- **真實尺寸與鏡頭控制**：自訂闊度、高度與書脊厚度（mm），可調鏡頭焦距（28–85mm）、距離、仰俯角、偏角、傾角及連續 360° 旋轉動畫。
- **影樓攝影光影與背景**：基於 Three.js `PMREMGenerator` 柔光箱環境與 `PCFSoftShadowMap`，支援 **透明 Alpha**、**純黑**、**純白** 三種背景與地面接觸陰影。
- **HD 影片與圖片匯出**：支援瀏覽器端無縫 360° 匯出 **MOV (Apple ProRes 4444 透明通道)**、**WebM (VP9 / VP8)** 及 **HD PNG**。

## 本地執行 Local Development

無需任何編譯或 Node.js 環境，直接使用 Python 3 啟動本地靜態伺服器即可：

```bash
python3 server.py --port 8765
```

然後於瀏覽器打開 `http://127.0.0.1:8765`。
