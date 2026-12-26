import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useDispatch } from "react-redux";
import { logInUser } from "@/features/auth/authThunks";
import { AuthLayout, Field, FormAlert, PasswordField, SubmitButton, authStyles } from "@/components/AuthLayout/AuthLayout.jsx";

const schema = yup.object({
    email: yup.string().trim().lowercase().required("Enter your email.").email("Enter a valid email."),
    password: yup.string().required("Enter your password."),
});

export default function LogIn() {
    const dispatch = useDispatch();
    const { register, handleSubmit, setError, setFocus, formState: { errors, isSubmitting } } = useForm({
        resolver: yupResolver(schema),
        mode: "onTouched",
        defaultValues: { email: "", password: "" },
    });

    const onSubmit = async (values) => {
        try {
            await dispatch(logInUser(values)).unwrap();
        } catch (message) {
            setError("root.server", { message: String(message) });
            setFocus("password", { shouldSelect: true });
        }
    };

    return (
        <AuthLayout
            title="Sign In to Desk"
            text="Get back to your predictions and your place in the Club Pool."
            switchText="New to Krikbuzz Live?"
            switchLink="Create a fan account"
            switchTo="/signup"
        >
            <FormAlert error={errors.root?.server} />
            <form className={authStyles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
                <Field
                    id="email"
                    label="Email Address"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="aarav@example.com"
                    error={errors.email}
                    {...register("email")}
                />
                <PasswordField
                    id="password"
                    label="Password"
                    autoComplete="current-password"
                    placeholder="Your password"
                    error={errors.password}
                    {...register("password")}
                />
                <SubmitButton busy={isSubmitting} busyText="Signing in…">Sign In</SubmitButton>
            </form>
        </AuthLayout>
    );
}
