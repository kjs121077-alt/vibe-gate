export default function Home() {
  return (
    <main>
      <h1>Payroll lookup</h1>
      <form action="/api/employees">
        <label>
          Department <input name="department" />
        </label>
        <button>Search</button>
      </form>
    </main>
  );
}
