from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization

# 1. Generate an ECDH private key matching the prime256v1 curve
private_key = ec.generate_private_key(ec.SECP256R1())

# 2. Serialize and save the Private Key
with open("receiver_private_key.pem", "wb") as f:
    f.write(private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption()
    ))

# 3. Serialize and save the Public Key
with open("receiver_public_key.pem", "wb") as f:
    f.write(private_key.public_key().public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo
    ))

print("[+] Successfully generated receiver_private_key.pem and receiver_public_key.pem!")