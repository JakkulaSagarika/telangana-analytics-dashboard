function PageHeading({ title, description }) {
  return (
    <header className="dashboard-heading">
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}

export default PageHeading;
