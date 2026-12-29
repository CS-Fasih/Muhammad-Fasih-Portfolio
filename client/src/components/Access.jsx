// Says plainly whether a project's code is public.
export default function Access({ project, short = false }) {
  if (project.access === 'open') {
    return (
      <p className="access">
        <a href={project.repo} target="_blank" rel="noopener noreferrer">{short ? 'Open source' : 'Open source on GitHub'}</a>
      </p>
    );
  }
  return (
    <p className="access access--private">
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3.25 7h9.5v7h-9.5z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      {short ? 'Private' : 'Private, closed source'}
    </p>
  );
}
