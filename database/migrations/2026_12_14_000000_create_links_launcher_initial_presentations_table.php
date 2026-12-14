<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('links_launcher_initial_presentations', function (Blueprint $table) {
            $table->uuid('links_launcher_key')->primary();
            $table->string('presentation_id')->nullable();
            $table->foreign('links_launcher_key', 'initial_presentation_launcher_fk')
                ->references('links_launcher_key')->on('links_launchers')
                ->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('links_launcher_initial_presentations');
    }
};
