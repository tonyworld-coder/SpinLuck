@props(['url'])
@php
    $appName = config('app.name', 'SpinLuck');
    $logoUrl = config('mail.logo_url');
    if (empty($logoUrl)) {
        $frontend = rtrim((string) config('app.frontend_url'), '/');
        $app = rtrim((string) config('app.url'), '/');
        $base = $frontend !== '' ? $frontend : $app;
        $logoUrl = $base.'/email-logo.png';
    }
@endphp
<tr>
<td class="header">
<a href="{{ $url }}" style="display: inline-block;">
@if (! empty($logoUrl))
<img src="{{ $logoUrl }}" class="logo" alt="{{ $appName }}">
@else
{{ $slot }}
@endif
</a>
</td>
</tr>
