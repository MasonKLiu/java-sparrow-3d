# 文鳥 3D 模型與三大花色照片素材清冊

以下為實際檢索確認、具開放授權（CC-BY / 免費商用圖庫）的文鳥／麻雀 3D 模型與三大花色參考照片來源，供建構寫實文鳥模型與貼圖使用。

---

## 一、 可下載之 3D 模型資源（支援 GLB / FBX / Blend）

> 註：Sketchfab 下載需登入免費帳號，下載 `.glb` 或 `.fbx` 後請放入 `assets/raw/`（已列入 `.gitignore`），即可透過 Blender 4.5 與本專案管線整合。

| 模型名稱 | 類型 / 特色 | 動畫 / 頂點數 | 授權 | 連結 |
| :--- | :--- | :--- | :--- | :--- |
| **JAVA SPARROW / BUNCHO** (`yume8958`) | 文鳥專屬雕塑參考模型 | 寫實文鳥比例 | 檢視頁確認 | https://sketchfab.com/3d-models/java-sparrow-buncho-06c239e06c234032a22f3ca85a3c617b |
| **Bun Chan** | 文鳥造型 3D 模型（可下載） | 0 動畫 / 5,768 verts | **CC Attribution** | https://sketchfab.com/3d-models/none-9c7c30440c0a4573b576b81a4b25369d |
| **Sparrow - Quirky Series** | 完整骨架與動作組（可下載，適合作為骨架動作底稿） | **18 動畫** / 1,085 verts | **CC Attribution** | https://sketchfab.com/3d-models/none-289e7db66cfa45fbbe7624b8f48f6c8c |
| **Sparrow Raven 9 animations** | 高面數寫實鳥類含 9 組動畫（可下載，匯入後可用 `process_bird.py` 減面） | **9 動畫** / 39,630 verts | **CC Attribution** | https://sketchfab.com/3d-models/none-27587d3c71ad46518cad2cdf245aa35e |
| **LittleGriffons sparrow** | 精巧鳥類含動畫（可下載） | 1 動畫 / 3,243 verts | **CC-BY-NC** | https://sketchfab.com/3d-models/none-254a72e0a96d4fc69027a611022ebb94 |
| **Java Sparrow by Lali** (Printables) | 高精度文鳥外型雕塑網格（STL，可匯入 Blender 重拓撲與綁骨） | 靜態雕塑 | Printables 頁確認 | https://www.printables.com/model/138449-java-sparrow |

---

## 二、 三大花色真實參考照片（供 Blender Stencil 照片投影）

> 註：Wikimedia Commons 伺服器阻擋自動化程式下載（HTTP 403），請直接於瀏覽器開啟連結下載高解析原圖，存至 `assets/references/`（已列入 `.gitignore`）。

| 花色 | 推薦圖片與圖庫來源 |
| :--- | :--- |
| **白文鳥 (White)** | - Wikimedia Commons `File:白文鳥.JPG`：https://commons.wikimedia.org/wiki/File:%E7%99%BD%E6%96%87%E9%B3%A5.JPG<br>- Wikimedia Commons `File:Yatomirekishi2.jpg`：https://commons.wikimedia.org/wiki/File:Yatomirekishi2.jpg |
| **櫻文鳥 / 原種文鳥 (Sakura)** | - Wikimedia Commons `Category:Lonchura oryzivora`：https://commons.wikimedia.org/wiki/Category:Lonchura_oryzivora<br>- Unsplash Java Sparrow 免費商用攝影：https://unsplash.com/s/photos/java-sparrow |
| **銀文鳥 (Silver)** | - Wikimedia Commons `File:Java Sparrow (Silver).JPG`：https://commons.wikimedia.org/wiki/File:Java_Sparrow_(Silver).JPG |

---

## 三、 下載後的快速接入流程

1. **接入外部 3D 模型**：將下載的 `.glb` / `.fbx` / `.blend` 放進 `assets/raw/`，告訴我檔名，我可幫您寫無頭 Blender 轉換腳本自動對應契約網格（`Mesh_Body`, `Mesh_Beak`, `Mesh_Eyes`, `Mesh_Legs`）、重命名動畫（`Idle`, `Hop`, `Peck`, `Mochi`）並跑完 `npm run build:assets`。
2. **接入三大花色照片**：將照片放進 `assets/references/`（或直接貼到對話中），即可用於 Blender Texture Paint Stencil 拓印或自動產出寫實 `public/textures/morph_*.webp`。
