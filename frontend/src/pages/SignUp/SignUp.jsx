import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { signUpUser } from "@/features/auth/authThunks";
import { AuthLayout, Field, FormAlert, PasswordField, SubmitButton, authStyles } from "@/components/AuthLayout/AuthLayout.jsx";



const schema = yup.object({

    name: yup.string().trim().required("Enter your name."),
    email: yup.string().trim().required("Enter your email.").email("Enter a valid email."),
    password: yup.string()
        .min(8,"At least 8 character")
        .matches(/[A-Z]/, "Include one uppercase letter")
        .matches(/[0-9]/,"Include one number")
        .required("Password is required"),

});

export default function SignUp() {
    
    const dispatch = useDispatch();
    const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
        resolver: yupResolver(schema),
        mode: "onTouched", // first check when the fan leaves a field, then on every key press
        defaultValues: { name: "", email: "", password: "" },
    });

    const onSubmit = async (values) => {
        try {
            await dispatch(signUpUser(values)).unwrap();
            // Nothing else to do: the slice sets isAuthenticated, and AuthPage sends the fan on.
        } catch (message) {
            if (/already|exist|taken|registered/i.test(message)) {
                setError("email", { type: "taken", message: "That email is already registered." }, { shouldFocus: true });
            } else {
                setError("root.server", { message: String(message) });
            }
        }
    };

    return (
        <AuthLayout
            title="Create Fan Account"
            text="Claim your Club Pool name and call the next over."
            socialText="Sign up with"
            switchText="Already have an account?"
            switchLink="Sign in to Desk"
            switchTo="/login"
        >
            <FormAlert error={errors.root?.server} />
            <form className={authStyles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
                <Field
                    id="name"
                    label="Full Name"
                    type="text"
                    autoComplete="name"
                    placeholder="Aarav Mehta"
                    error={errors.name}
                    {...register("name")}
                />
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
                >
                    {errors.email?.type === "taken" && <Link to="/login" className={authStyles.link}>Sign in instead</Link>}
                </Field>
                <PasswordField
                    id="password"
                    label="Password"
                    autoComplete="new-password"
                    placeholder="Choose a password"
                    hint="At least 8 characters."
                    error={errors.password}
                    {...register("password")}
                />
                <SubmitButton busy={isSubmitting} busyText="Creating account…">Join Broadcast Desk</SubmitButton>
            </form>
        </AuthLayout>
    );
}
