export function SetupNotice() {
  return (
    <div className="lg-wrap">
      <div className="lg-card setup">
        <h1>Connect Supabase to use the CMS</h1>
        <p>The public site is running on its built-in starting content. To edit it:</p>
        <ol>
          <li>Create a Supabase project and run <code>supabase/migrations/0001_init.sql</code> in its SQL editor.</li>
          <li>Copy <code>.env.example</code> to <code>.env.local</code> and fill in the project URL, anon key and service role key.</li>
          <li>Run <code>npm run seed</code> to load the content and create the default admin user.</li>
          <li>Restart the dev server and sign in at <code>/login</code>.</li>
        </ol>
        <p className="a-muted">Full steps are in README.md.</p>
      </div>
    </div>
  );
}
