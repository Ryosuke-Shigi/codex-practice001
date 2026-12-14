<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('link_button_settings', function (Blueprint $table) {
            $table->uuid('link_key')->primary();
            $table->string('shape')->nullable();
            $table->string('content_type')->nullable();
            $table->string('button_label')->nullable();
            $table->string('forward_effect_id')->nullable();
            $table->string('return_effect_id')->nullable();
            $table->foreign('link_key')->references('link_key')->on('links')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('link_button_settings');
    }
};
