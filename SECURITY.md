# Politique de sécurité

## Versions suivies

Seule la **dernière version publiée** de Streampack Kaelyx reçoit des correctifs de sécurité. Les mises à jour s'installent automatiquement.

## Signaler une faille

Merci de **ne pas** publier une faille dans une issue publique.

- Signalement privé GitHub : onglet **Security › Report a vulnerability** de ce dépôt ;
- ou par e-mail : youen.decou@icloud.com

Indiquez la version concernée, les étapes pour reproduire et l'impact possible. Vous recevrez un accusé de réception sous 7 jours. Le correctif sera publié dans une mise à jour, et votre signalement crédité si vous le souhaitez.

## Vérifier l'installateur

Téléchargez uniquement depuis https://devyouen.github.io/streampack-kaelyx/ ou depuis les Releases de ce dépôt. L'empreinte SHA-256 de chaque installateur est affichée sur la page de la version et sur https://devyouen.github.io/streampack-kaelyx/docs/securite.html :

```powershell
Get-FileHash .\Streampack-Kaelyx-Setup.exe -Algorithm SHA256
```
