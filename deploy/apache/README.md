# Apache (LiteHost / cPanel)

Most panels point document roots for you. Use these only if you control vhosts.

## API — document root = `backend/public`

Laravel’s `backend/public/.htaccess` already rewrites to `index.php`.  
Ensure PHP 8.1+ and `mod_rewrite` are on.

## Frontend — document root = uploaded `frontend/dist`

SPA fallback ships as `frontend/public/.htaccess` (copied into `dist` on build):

```apache
<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteBase /
    RewriteRule ^index\.html$ - [L]
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteRule . /index.html [L]
</IfModule>
```

Without this, refresh on `/login`, `/wallet`, `/games/1`, etc. returns 404.
