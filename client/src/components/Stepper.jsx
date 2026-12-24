const circle = {
  done: 'bg-green-800 text-white',
  current: 'bg-amber-700 text-white',
  bad: 'bg-red-800 text-white',
  todo: 'bg-gray-200 text-gray-700',
};

export default function Stepper({ steps }) {
  return (
    <ol className="mt-4 flex overflow-x-auto pb-1">
      {steps.map((s, i) => (
        <li
          key={i}
          className={`relative flex min-w-28 flex-1 flex-col items-center text-center text-sm before:absolute before:left-[-50%] before:top-4 before:h-0.5 before:w-full ${
            steps[i - 1]?.state === 'done' ? 'before:bg-green-800' : 'before:bg-gray-300'
          } ${i === 0 ? 'before:hidden' : ''}`}
        >
          <span className={`relative z-10 mb-2 grid size-8 place-items-center rounded-full font-bold ${circle[s.state]}`}>
            {s.state === 'done' ? '✓' : i + 1}
          </span>
          <span className="font-semibold">{s.label}</span>
          <span className="text-gray-500">{s.sub}</span>
        </li>
      ))}
    </ol>
  );
}