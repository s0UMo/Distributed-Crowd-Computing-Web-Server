// ── Cryptography Pipeline (ECDH + DNA-XOR + AES-CBC-256) ────────────────

const BASE_FOR_BITS = { 0: 'A', 1: 'T', 2: 'G', 3: 'C' };
const BITS_FOR_BASE = { 'A': 0, 'T': 1, 'G': 2, 'C': 3 };

function bytesToDna(data) {
    const out = [];
    for (let i = 0; i < data.length; i++) {
        const byte = data[i];
        out.push(BASE_FOR_BITS[(byte >> 6) & 3]);
        out.push(BASE_FOR_BITS[(byte >> 4) & 3]);
        out.push(BASE_FOR_BITS[(byte >> 2) & 3]);
        out.push(BASE_FOR_BITS[byte & 3]);
    }
    return out.join('');
}

function dnaToBytes(dna) {
    if (dna.length % 4 !== 0) {
        throw new Error("DNA sequence length must be a multiple of 4.");
    }
    const out = new Uint8Array(dna.length / 4);
    for (let i = 0; i < dna.length; i += 4) {
        let byteVal = 0;
        for (let j = 0; j < 4; j++) {
            byteVal = (byteVal << 2) | BITS_FOR_BASE[dna[i + j]];
        }
        out[i / 4] = byteVal;
    }
    return out;
}

async function deriveDnaKeystream(password, lengthInBases) {
    const encoder = new TextEncoder();
    const seed = encoder.encode(password);
    const totalBytesNeeded = Math.floor((lengthInBases + 3) / 4);
    
    const blocks = [];
    let produced = 0;
    let counter = 0;
    
    while (produced < totalBytesNeeded) {
        const counterBytes = new Uint8Array(4);
        counterBytes[0] = (counter >> 24) & 255;
        counterBytes[1] = (counter >> 16) & 255;
        counterBytes[2] = (counter >> 8) & 255;
        counterBytes[3] = counter & 255;
        
        const dataToHash = new Uint8Array(seed.length + 4);
        dataToHash.set(seed, 0);
        dataToHash.set(counterBytes, seed.length);
        
        const hashBuffer = await crypto.subtle.digest("SHA-256", dataToHash);
        const hashBytes = new Uint8Array(hashBuffer);
        blocks.push(hashBytes);
        produced += hashBytes.length;
        counter++;
    }
    
    const allBytes = new Uint8Array(produced);
    let offset = 0;
    for (const block of blocks) {
        allBytes.set(block, offset);
        offset += block.length;
    }
    const finalBytes = allBytes.slice(0, totalBytesNeeded);
    return bytesToDna(finalBytes).slice(0, lengthInBases);
}

function dnaXor(seqA, seqB) {
    if (seqA.length !== seqB.length) {
        throw new Error("DNA sequences must be the same length to XOR.");
    }
    const out = [];
    for (let i = 0; i < seqA.length; i++) {
        const xoredBits = BITS_FOR_BASE[seqA[i]] ^ BITS_FOR_BASE[seqB[i]];
        out.push(BASE_FOR_BITS[xoredBits]);
    }
    return out.join('');
}

async function getAesKey(password) {
    const encoder = new TextEncoder();
    const pwBytes = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest("SHA-256", pwBytes);
    
    return await crypto.subtle.importKey(
        "raw",
        hashBuffer,
        { name: "AES-CBC" },
        false,
        ["encrypt", "decrypt"]
    );
}

async function aesEncryptBytes(data, password) {
    const key = await getAesKey(password);
    const iv = crypto.getRandomValues(new Uint8Array(16));
    
    const ciphertextBuffer = await crypto.subtle.encrypt(
        {
            name: "AES-CBC",
            iv: iv
        },
        key,
        data
    );
    
    const ciphertext = new Uint8Array(ciphertextBuffer);
    const result = new Uint8Array(iv.length + ciphertext.length);
    result.set(iv, 0);
    result.set(ciphertext, iv.length);
    return result;
}

async function aesDecryptBytes(data, password) {
    const key = await getAesKey(password);
    const iv = data.slice(0, 16);
    const ciphertext = data.slice(16);
    
    const decryptedBuffer = await crypto.subtle.decrypt(
        {
            name: "AES-CBC",
            iv: iv
        },
        key,
        ciphertext
    );
    
    return new Uint8Array(decryptedBuffer);
}

async function mode2Encrypt(fileData, password) {
    const dnaPlain = bytesToDna(fileData);
    const keystream = await deriveDnaKeystream(password, dnaPlain.length);
    const scrambledDna = dnaXor(dnaPlain, keystream);
    const scrambledBytes = dnaToBytes(scrambledDna);
    const aesBlob = await aesEncryptBytes(scrambledBytes, password);
    return bytesToDna(aesBlob);
}

async function mode2Decrypt(dnaPayload, password) {
    const aesBlob = dnaToBytes(dnaPayload);
    const scrambledBytes = await aesDecryptBytes(aesBlob, password);
    const scrambledDna = bytesToDna(scrambledBytes);
    const keystream = await deriveDnaKeystream(password, scrambledDna.length);
    const dnaPlain = dnaXor(scrambledDna, keystream);
    return dnaToBytes(dnaPlain);
}

// ── ECDH Key Exchange helpers ───────────────────────────

async function importPublicPem(pem) {
    const pemHeader = "-----BEGIN PUBLIC KEY-----";
    const pemFooter = "-----END PUBLIC KEY-----";
    const pemContents = pem
        .replace(pemHeader, "")
        .replace(pemFooter, "")
        .replace(/\s/g, "");
        
    const binaryDerString = window.atob(pemContents);
    const binaryDer = new Uint8Array(binaryDerString.length);
    for (let i = 0; i < binaryDerString.length; i++) {
        binaryDer[i] = binaryDerString.charCodeAt(i);
    }
    
    return await crypto.subtle.importKey(
        "spki",
        binaryDer,
        {
            name: "ECDH",
            namedCurve: "P-256"
        },
        true,
        []
    );
}

async function exportPublicPem(publicKey) {
    const exported = await crypto.subtle.exportKey("spki", publicKey);
    const exportedArray = new Uint8Array(exported);
    
    let binary = "";
    for (let i = 0; i < exportedArray.length; i++) {
        binary += String.fromCharCode(exportedArray[i]);
    }
    const base64 = window.btoa(binary);
    const matches = base64.match(/.{1,64}/g);
    const pemBody = matches ? matches.join('\n') : base64;
    
    return `-----BEGIN PUBLIC KEY-----\n${pemBody}\n-----END PUBLIC KEY-----\n`;
}

async function deriveSharedPassword(privateKey, peerPublicKey) {
    const sharedSecretBuffer = await crypto.subtle.deriveBits(
        {
            name: "ECDH",
            public: peerPublicKey
        },
        privateKey,
        256
    );
    
    const hashBuffer = await crypto.subtle.digest("SHA-256", sharedSecretBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
