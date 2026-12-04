# Publishing this repo to GitHub

Repository target: **https://github.com/tonyworld-coder/SpinLuck**

## Status

Local `main` has an initial commit. Push when `gh` is logged in on your machine.

## 1. Log in to GitHub CLI (once)

In **PowerShell** or **Cursor terminal** (same machine):

```powershell
gh auth login
```

Choose: **GitHub.com** → **HTTPS** → **Yes** to Git credentials → **Login with a web browser**.

Verify:

```powershell
gh auth status
```

> Logging into github.com in a browser is not enough — the **CLI** must show “Logged in”.

## 2. Create repo and push (one command)

From the project root:

```powershell
cd C:\laragon\www\SpinLuck
powershell -ExecutionPolicy Bypass -File .\scripts\publish-to-github.ps1
```

This creates **tonyworld-coder/SpinLuck** (public) if missing, sets `origin`, and pushes `main`.

### Manual alternative

```powershell
cd C:\laragon\www\SpinLuck
gh repo create SpinLuck --public --description "Full-stack game lobby platform — Laravel API + React SPA"
git remote add origin https://github.com/tonyworld-coder/SpinLuck.git
git push -u origin main
```

Use SSH if you prefer: `git@github.com:tonyworld-coder/SpinLuck.git`

## 3. Before every push

```powershell
git status
```

Confirm no `backend/.env`, `frontend/.env`, `vendor/`, or `node_modules/`.

## 4. For recruiters

- Pin the repo on your GitHub profile.
- Link: https://github.com/tonyworld-coder/SpinLuck
- Clone instructions: [LOCAL-SETUP.md](./LOCAL-SETUP.md)

## 5. Private vs public

To switch to private after creation:

```powershell
gh repo edit tonyworld-coder/SpinLuck --visibility private
```