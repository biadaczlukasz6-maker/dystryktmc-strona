# Panel administracji DystryktMC

Panel jest pod adresem `/admin.html`. Po podłączeniu Supabase strona publiczna pozostaje statyczna na GitHub Pages, a Supabase bezpiecznie przechowuje ogłoszenia i screeny. Dzięki temu wpisy są widoczne u wszystkich odwiedzających.

## Jednorazowe uruchomienie

1. Utwórz bezpłatny projekt w [Supabase](https://supabase.com/dashboard). Zapisz hasło bazy w bezpiecznym miejscu.
2. W projekcie wybierz **SQL Editor**, otwórz lokalny plik `supabase-setup.sql`, wklej całą jego zawartość i wybierz **Run**.
3. Otwórz **Project Settings → API** i skopiuj **Project URL** oraz **anon/public key**. Do strony wolno wkleić tylko klucz `anon`/`publishable`. Nigdy nie wklejaj `service_role`/`secret`.
4. W pliku `supabase-config.js` wpisz:

   ```js
   window.DYSTRYKT_SUPABASE_CONFIG = {
     url: "https://TWOJ-PROJEKT.supabase.co",
     anonKey: "TWOJ_KLUCZ_ANON_PUBLIC"
   };
   ```

5. W Supabase przejdź do **Authentication → Settings** i wyłącz publiczne rejestrowanie nowych użytkowników. Następnie w **Authentication → Users → Add user** utwórz konto administracyjne, używając prywatnego adresu e-mail i silnego hasła.
6. Skopiuj UUID tego konta z listy użytkowników. W **SQL Editor** uruchom osobno polecenie, podmieniając UUID:

   ```sql
   insert into public.site_admins (user_id)
   values ('UUID-UZYTKOWNIKA-Z-SUPABASE');
   ```

7. Wgraj zmieniony `supabase-config.js` na GitHub razem z plikami panelu. Otwórz `https://biadaczlukasz6-maker.github.io/dystryktmc-strona/admin.html` i zaloguj się utworzonym kontem.

## Co może robić administracja

- Publikować ogłoszenia albo zapisać je jako szkic.
- Oznaczać wpis jako ważny, aktualizację, wydarzenie lub nowość.
- Wysyłać do galerii obrazy JPG, PNG i WebP do 8 MB, z podpisem.
- Przeglądać i usuwać wpisy oraz screeny.
- Korzystać z szybkich odnośników do Discorda i ItemShopu.

## Dostęp i prywatność

Uprawnienia do zapisu sprawdza Supabase Row Level Security, a nie sam interfejs strony. Tylko identyfikatory dopisane do tabeli `site_admins` mogą publikować lub usuwać treści. Anonimowi odwiedzający mogą wyłącznie czytać opublikowane ogłoszenia i obrazy galerii. W publicznym pliku konfiguracyjnym nie ma sekretnego klucza.

Jeśli ktoś z ekipy nie ma już dostępu, usuń jego rekord z `public.site_admins`, a w razie potrzeby zablokuj konto w **Authentication → Users**. Hasła do Supabase nie należy wysyłać na Discord ani umieszczać w repozytorium.
