#!/usr/bin/env node
/**
 * Generate a VAPID keypair for ChunkMaster Web Push notifications.
 *
 * Usage:
 *   node scripts/generate-vapid-keys.mjs
 *
 * Copy the output values into `.env.local` (for local testing) and
 * Vercel Project Settings -> Environment Variables (for production).
 */

import webpush from "web-push";

const { publicKey, privateKey } = webpush.generateVAPIDKeys();

console.log("# Add these to .env.local and Vercel Environment Variables:");
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY="${publicKey}"`);
console.log(`VAPID_PRIVATE_KEY="${privateKey}"`);
console.log('VAPID_SUBJECT="mailto:support@chunkmaster.app"');
