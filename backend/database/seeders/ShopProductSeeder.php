<?php

namespace Database\Seeders;

use App\Models\ShopProduct;
use Illuminate\Database\Seeder;

class ShopProductSeeder extends Seeder
{
    public function run(): void
    {
        $products = [
            [
                'slug' => 'spinluck-brand-starter-kit',
                'name' => 'SpinLuck Brand Starter Kit',
                'description' => 'Digital logo variants, color guide, and social banner templates for small businesses. Delivered by email within 24 hours.',
                'price' => 2500,
                'delivery_note' => 'Download link sent to your checkout email within 24 hours.',
                'sort_order' => 1,
            ],
            [
                'slug' => 'social-promo-pack',
                'name' => 'Social Media Promo Pack',
                'description' => 'Ready-to-edit promo layouts for Instagram and WhatsApp Status (PNG + brief usage guide).',
                'price' => 1500,
                'delivery_note' => 'Files sent to your checkout email within 24 hours.',
                'sort_order' => 2,
            ],
            [
                'slug' => 'invoice-template-pack',
                'name' => 'Small Business Invoice Template Pack',
                'description' => 'Printable and digital invoice templates (PDF + editable formats) for Nigerian SMEs.',
                'price' => 1000,
                'delivery_note' => 'Delivery by email within 24 hours.',
                'sort_order' => 3,
            ],
            [
                'slug' => 'event-flyer-guide',
                'name' => 'Event Flyer Design Guide (PDF)',
                'description' => 'Step-by-step PDF guide with sample layouts for church, school, and community events.',
                'price' => 800,
                'delivery_note' => 'PDF link emailed within 24 hours.',
                'sort_order' => 4,
            ],
            [
                'slug' => 'platform-quick-start',
                'name' => 'SpinLuck Platform Quick Start Guide',
                'description' => 'Digital guide covering account setup, wallet funding, and joining your first lobby safely.',
                'price' => 500,
                'delivery_note' => 'PDF guide sent to your checkout email within 24 hours.',
                'sort_order' => 5,
            ],
        ];

        foreach ($products as $row) {
            ShopProduct::query()->updateOrCreate(
                ['slug' => $row['slug']],
                array_merge($row, ['is_active' => true]),
            );
        }
    }
}
