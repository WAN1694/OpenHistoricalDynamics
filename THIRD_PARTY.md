# Third-party and asset register

This register records the provenance, rights status, and attribution obligations of materials that are not owned or controlled by the project. Code, research documents, and artwork are tracked separately and must not share a single blanket license.

| Path | Source and provenance | Applicable terms | Attribution required | Status |
| --- | --- | --- | --- | --- |
| `game/relief15.svg`, `game/relief17.png` | 国土地理院「地理院タイル（標高タイル）」を加工した地図。等高線を概化したもの。 | 政府標準利用規約（互換） | 「出典：国土地理院」を明記（`relief15.svg` の `<title>` に「国土地理院・標高タイルを加工して作成」を内蔵済み） | 出典記載あり |
| `game/world.js` | 戦国期の人物名・官位・家・能力値・家紋番号などの初期データ。史実名は事実に属するが、能力値と家紋番号の編成が商業ゲーム「太閤立志伝V」（コーエーテクモ）のデータを参考にしている。 | 史実名は著作権対象外。数値編成の権利は未確認。 | 権利確認まで独自権利を主張しない | 要確認 |
| `game/dawn22.png`, `game/noon22.png` | `ui22.py` が生成した検証スクリーンショット。`relief15.svg` / `relief17.png`（地理院タイル）を描画に含む。 | 政府標準利用規約（互換）＋プロジェクト生成物 | 「出典：国土地理院」 | 出典記載あり |
| フォント | `index.html` は OS 内蔵フォント（system-ui / Microsoft YaHei / SimSun / STSong）を使用。フォントファイルは同梱していない。 | 同梱なし（配布不要） | なし | 同梱なし |
| 家紋 | `world.js` は家紋画像でなく番号による幾何的な代替表示を使用（`近畿/记忆库/15-家中与领国.md` 参照）。実画像は同梱していない。 | 同梱なし | なし | 同梱なし |

## Rules

- Record map, terrain, historical data, crests, icons, fonts, screenshots, third-party code, and generated or downloaded assets by file or source batch.
- Unverified rights must be flagged, not claimed. Do not mark material CC0 or public domain without documentary evidence.
- A tool used to create a work does not replace source, contributor, or third-party attribution records.
- Code, research documents, and artwork require separate rights and license checks.
- Private paths, secrets, account information, original saves, third-party game programs, proprietary resource packs, and unrelated source data must not be published.

## Open items (owner decision required)

- `game/world.js` の能力値・家紋番号の編成が商業ゲーム由来か否か、その範囲を確定し、公開可否を判断する。
- 必要に応じて、能力値を自前の推定値に差し替える、または `world.js` の該当部分を分離して公開対象から除外する。
