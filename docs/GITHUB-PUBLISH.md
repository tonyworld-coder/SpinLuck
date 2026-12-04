# Publishing this repo to GitHub

One-time setup after creating an empty repository on GitHub.

## 1. Create the remote

On GitHub: **New repository** → name e.g. `SpinLuck` → **do not** add README if this folder already has one.

## 2. Git identity (once per machine or per repo)

Git needs your name and email for commits. Use the **same email as your GitHub account** (or your GitHub noreply address).

```powershell
# Repo only (recommended):
cd C:\laragon\www\SpinLuck
git config user.name "Your Full Name"
git config user.email "you@example.com"
```

## 3. Commit and push (PowerShell)

The repo is already initialized on `main` with files staged. From the project root:

```powershell
cd C:\laragon\www\SpinLuck

# Review what will be committed — must NOT list .env, vendor, node_modules
git status

git commit -m "Initial commit: SpinLuck Laravel API + React SPA"

git remote add origin https://github.com/tonyworld-coder/SpinLuck.git
git push -u origin main
```

Use SSH if you prefer: `git@github.com:tonyworld-coder/SpinLuck.git`

## 4. Before every push

```powershell
git status
```

Confirm no:

- `backend/.env`, `frontend/.env`
- `backend/vendor/`, `frontend/node_modules/`
- PalmPay / Paystack private keys in tracked files

## 5. For recruiters

- Pin the repo on your GitHub profile.
- Point to [README.md](../README.md) and [LOCAL-SETUP.md](./LOCAL-SETUP.md).
- Optional: add screenshots under `docs/screenshots/` and link them from the README.

## 6. Private vs public

- **Public** — easy for HR to open; safe only after the checks above.
- **Private** — invite reviewers with read access; link still works on your CV.