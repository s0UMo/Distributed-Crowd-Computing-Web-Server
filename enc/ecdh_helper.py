# ecdh_helper.py
import hashlib
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization

def generate_ecdh_keypair():
    """Generates an ECC Private Key and its corresponding Public Key."""
    # Using SECP256R1 (an NIST standard curve widely used in ECC)
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_key = private_key.public_key()
    return private_key, public_key

def serialize_public_key(public_key) -> bytes:
    """Converts the public key point to bytes so it can be sent over a network or saved."""
    return public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo
    )

def deserialize_public_key(public_key_bytes: bytes):
    """Converts received public key bytes back into an Elliptic Curve point object."""
    return serialization.load_pem_public_key(public_key_bytes)

def compute_shared_password(private_key, peer_public_key) -> str:
    """
    Computes the shared secret point and hashes it into a 
    32-character hex password string string for the DNA pipeline.
    """
    shared_secret = private_key.exchange(ec.ECDH(), peer_public_key)
    # Perform a SHA-256 hash on the secret to ensure high entropy string representation
    hashed_secret = hashlib.sha256(shared_secret).hexdigest()
    return hashed_secret