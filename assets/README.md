# 3D 原始資產目錄

本目錄下的 `raw/` 與 `build/` 已列入 `.gitignore`，不會推送到 GitHub：

- `assets/raw/sparrow_raw.blend`：放入混合建模與照片投影完成的原始 Blender 檔。
- `assets/build/sparrow_raw.glb`：執行 `npm run assets:export` 後由 Blender 無頭輸出的中繼檔。

## 一鍵轉換與品管

```bash
npm run build:assets
```

輸出結果會自動壓縮為 `public/models/java_sparrow.glb`（Draco + WebP），並由 `scripts/validate_glb.mjs` 進行合約與效能驗收。
