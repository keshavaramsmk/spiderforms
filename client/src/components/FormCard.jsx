import { Link } from 'react-router-dom';
import { Card, buttonClass } from './ui';


export default function FormCard({ form, activeApplicationId }) {
  return (
    <Card className="flex flex-col justify-between gap-4 p-5">
      <div>
        <h3 className="font-semibold">{form.title}</h3>
        <p className="text-sm text-gray-500">{form.issuedBy.name}</p>
        {form.description && <p className="mt-2 line-clamp-2 text-sm text-gray-500">{form.description}</p>}
      </div>
      {activeApplicationId ? (
        <Link to={`/applications/${activeApplicationId}`} className={buttonClass('ghost')}>View application</Link>
      ) : (
        <Link to={`/forms/${form._id}`} className={buttonClass()}>Fill Form</Link>
      )}
    </Card>
  );
}