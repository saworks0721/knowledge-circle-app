# Knowledge Circle

元同僚や専門家仲間など、組織の外のつながりで経験や知恵を共有する招待制の Web アプリ。

An invitation-only web app for sharing experience and know-how with people outside your organization, such as former colleagues and fellow professionals.

## 構成 / Architecture

- フロントエンド：React + Vite（リポジトリ直下）
  Frontend: React + Vite (repository root)
- API：Azure Functions（`api/`、Node.js）
  API: Azure Functions (`api/`, Node.js)
- データ：Azure Cosmos DB（データベース `knowledgecircle`、コンテナー `items`、パーティションキー `/groupId`）
  Data: Azure Cosmos DB (database `knowledgecircle`, container `items`, partition key `/groupId`)
- AI：Azure OpenAI（Chat Completions）
  AI: Azure OpenAI (Chat Completions)
- 公開先：Azure Static Web Apps（Free プラン）
  Hosting: Azure Static Web Apps (Free plan)

## ローカルで動かす / Run locally

1. `api/local.settings.example.json` をコピーして `api/local.settings.json` を作り、接続情報を入れる（Git には入らない）
   Copy `api/local.settings.example.json` to `api/local.settings.json` and add your connection settings (this file is excluded from Git).
2. ターミナル1：`cd api` → `npm install` → `func start`
   Terminal 1: `cd api` → `npm install` → `func start`
3. ターミナル2（リポジトリ直下）：`npm run dev` → http://localhost:5173
   Terminal 2 (repository root): `npm run dev` → http://localhost:5173

ローカルでは仮のサインインになります。Microsoft ボタンで利用者A、GitHub ボタンで利用者B としてサインインします。

Locally, sign-in is simulated. The Microsoft button signs you in as User A, and the GitHub button signs you in as User B.

## テスト / Tests

`cd api` → `npm test`（グループ外への漏えい防止と招待の動作を確認）

`cd api` → `npm test` (checks that data does not leak outside a group and that invitations work correctly)
